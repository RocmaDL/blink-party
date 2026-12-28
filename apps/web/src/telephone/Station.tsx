"use client";

import { useCallback, useEffect, useState } from "react";
import { dureeMs, type ActionAttendue, type EtatPrive, type EtatPublic, type IdObjet, type JoueurPublic, type OffreStation } from "@blink/shared";
import { Bouton, Icone, Ligne } from "../composants";
import { Piece } from "../da";
import { pluriel } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { EcranAction, ImageObjet, JaugeBlink, Tuile, useEnvoi, vibrer } from "./commun";
import { PAR_PAGE, phraseApresStation, rangerEtal } from "./tour";

type ActionStation = Extract<ActionAttendue, { type: "station" }>;

export interface Achats {
  liste: IdObjet[];
  depense: number;
}

const AUCUN: Achats = { liste: [], depense: 0 };

/** Les achats du passage en cours, gardés pour cet onglet : un téléphone rechargé retrouve sa vraie bourse. */
const CLE_ACHATS = "blink:achats";

function relireAchats(cle: string, restants: number): Achats {
  if (!cle) return AUCUN;
  try {
    const m = JSON.parse(sessionStorage.getItem(CLE_ACHATS) ?? "null") as { cle: string; restants: number; achats: Achats } | null;
    return m?.cle === cle && m.restants === restants ? m.achats : AUCUN;
  } catch {
    return AUCUN; // stockage refusé
  }
}

/**
 * Les achats sont réglés à la fermeture de la Station : jusque-là, ni la bourse ni l’inventaire ne bougent dans l’état
 * du serveur. On les compte ici, un par un, quand `achatsRestants` confirme la demande.
 */
export function useAchatsStation(action: ActionStation | null, etat: EtatPublic | null): { achats: Achats; demander: (o: OffreStation) => void } {
  const cle = action && etat ? `${etat.tour}:${etat.joueurActifId}` : "";
  const restants = action?.achatsRestants ?? 0;
  const [memo, setMemo] = useState<{ cle: string; restants: number; achats: Achats; demande: OffreStation | null }>(() => ({ cle, restants, achats: relireAchats(cle, restants), demande: null }));
  if (memo.cle !== cle) {
    setMemo({ cle, restants, achats: relireAchats(cle, restants), demande: null });
  } else if (cle && restants !== memo.restants) {
    const d = restants < memo.restants ? memo.demande : null;
    setMemo({ cle, restants, achats: d ? { liste: [...memo.achats.liste, d.objet], depense: memo.achats.depense + d.prix } : memo.achats, demande: null });
  }
  const { achats } = memo;
  const ferme = !!etat && !cle;
  useEffect(() => {
    try {
      if (cle && achats.liste.length > 0) sessionStorage.setItem(CLE_ACHATS, JSON.stringify({ cle, restants, achats }));
      else if (ferme) sessionStorage.removeItem(CLE_ACHATS); // réglés par le serveur
    } catch {
      /* stockage refusé : seul un rechargement dans la Station s’en ressent */
    }
  }, [cle, restants, achats, ferme]);
  const demander = useCallback((o: OffreStation) => setMemo((m) => ({ ...m, demande: o })), []);
  return { achats: memo.cle === cle && cle ? memo.achats : AUCUN, demander };
}

function raisonRefus(o: OffreStation, bourse: number): string {
  if (/pièces/i.test(o.raison ?? "") && o.prix > bourse) return `Il te manque ${pluriel(o.prix - bourse, "pièce", "pièces")}`;
  if (o.raison === "Inventaire plein") return "Tes 3 places sont prises";
  return o.raison ?? "Pas disponible";
}

/** Pourquoi aucun objet n’est achetable : la même raison pour tous (places prises, achats du passage), sinon la bourse. */
function raisonGenerale(offres: OffreStation[]): string {
  if (offres.some((o) => o.raison === "Inventaire plein")) return "Tes 3 places sont prises.";
  const limite = offres.find((o) => /achats/.test(o.raison ?? ""))?.raison;
  return limite ? `${limite}.` : "Pas assez de pièces pour un objet.";
}

function TuileOffre({ offre: o, bourse, choisie, desactivee, surAppui }: { offre: OffreStation; bourse: number; choisie: boolean; desactivee: boolean; surAppui: () => void }) {
  const epuise = o.raison === "Épuisé";
  const remise = o.prixInitial !== undefined && o.prixInitial > o.prix;
  const suite = epuise ? "épuisé" : `${pluriel(o.prix, "pièce", "pièces")}${o.achetable ? "" : `, ${raisonRefus(o, bourse)}`}`;
  return (
    <Tuile
      visuel={<ImageObjet id={o.objet} />}
      nom={OBJET[o.objet].nom}
      detail={epuise ? "Épuisé" : <><Piece taille={20} />{remise && <s>{o.prixInitial}</s>}<b>{o.prix}</b></>}
      etiquette={`${OBJET[o.objet].nom}, ${suite}`}
      choisie={choisie}
      eteinte={!o.achetable}
      desactivee={desactivee}
      surAppui={surAppui}
    />
  );
}

/** L’étal : une tuile par objet. Un appui montre l’effet, un second bouton achète. */
export function Station({ action, moi, prive, etat, achats, surDemande }: { action: ActionStation; moi: JoueurPublic; prive: EtatPrive; etat: EtatPublic; achats: Achats; surDemande: (o: OffreStation) => void }) {
  const [choisi, setChoisi] = useState<IdObjet | null>(null);
  const [suite, setSuite] = useState(false);
  const [jette, setJette] = useState(false);
  const [aJeter, setAJeter] = useState<IdObjet | null>(null);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${action.achatsRestants}:${prive.inventaire.join()}`);
  const bourse = moi.pieces - achats.depense;
  const offre = action.offres.find((o) => o.objet === choisi) ?? null;
  const plein = action.offres.some((o) => o.raison === "Inventaire plein") && !action.offres.some((o) => o.achetable);
  const temps = { finA: etat.phaseFinA, dureeMs: dureeMs("achat_max") };

  if (jette && prive.inventaire.length > 0) {
    const fermer = () => {
      setJette(false);
      setAJeter(null);
    };
    return (
      <EcranAction titre={"Quel objet jeter\u00A0?"} {...temps}>
        <div className="offres" role="group" aria-label="Tes objets">
          {prive.inventaire.map((id, i) => (
            <Ligne key={`${id}-${i}`} debut={<ImageObjet id={id} />} titre={OBJET[id].nom} detail={OBJET[id].effet} choisie={aJeter === id} surAppui={() => { vibrer(10); setAJeter(aJeter === id ? null : id); }} />
          ))}
        </div>
        <div className="duo">
          <Bouton variante="secondaire" taille="moyen" onClick={fermer}>Annuler</Bouton>
          <Bouton disabled={!aJeter || enCours !== null} onClick={() => { if (aJeter) envoyer("jeter", { type: "jeter_objet", objet: aJeter }); fermer(); }}>Jeter</Bouton>
        </div>
      </EcranAction>
    );
  }

  const { devant, derriere } = rangerEtal(action.offres, bourse);
  const reste = suite && derriere.length > 0;
  const montres = reste ? derriere : devant;
  const serre = montres.length >= PAR_PAGE && derriere.length > 0;
  const rienAPrendre = !action.offres.some((o) => o.achetable);
  const changer = (vers: boolean) => {
    setSuite(vers);
    setChoisi(null);
  };
  const dernier = achats.liste.at(-1);
  // La Station s’ouvre aussi quand le pion ne fait que passer : le joueur doit savoir que son tour continue.
  const ensuite = phraseApresStation(etat.pasRestants);
  return (
    <EcranAction titre="La Station" sousTitre={ensuite} {...temps}>
      {montres.length === 0 ? (
        <Bouton variante="secondaire" taille="moyen" large onClick={() => changer(true)}>Voir les {derriere.length} objets</Bouton>
      ) : (
        <div className={`tuiles tuiles--etal ${serre ? "tuiles--serrees" : ""} ${ensuite ? "tuiles--passage" : ""}`} role="group" aria-label={reste ? "Le reste de l’étal" : "Objets à ta portée"}>
          {montres.map((o) => (
            <TuileOffre key={o.objet} offre={o} bourse={bourse} choisie={o.objet === choisi} desactivee={enCours !== null} surAppui={() => setChoisi(o.objet === choisi ? null : o.objet)} />
          ))}
          {reste ? devant.length > 0 && (
            <Tuile classe="tuile--suite" visuel={<Icone nom="gauche" taille={30} />} nom="Retour" etiquette="Retour aux objets à ta portée" surAppui={() => changer(false)} />
          ) : (
            derriere.length > 0 && <Tuile classe="tuile--suite" visuel={<b>+{derriere.length}</b>} nom={derriere.length > 1 ? "autres" : "autre"} etiquette={`Voir ${pluriel(derriere.length, "autre objet", "autres objets")}`} surAppui={() => changer(true)} />
          )}
        </div>
      )}
      <div className={`fiche fiche--etal ${serre ? "fiche--nommee" : ""} ${ensuite ? "fiche--passage" : ""}`} aria-live="polite">
        {offre ? (
          <>
            {serre && <p className="fiche__nom">{OBJET[offre.objet].nom}</p>}
            <p className="fiche__effet">{offre.achetable ? OBJET[offre.objet].effet : raisonRefus(offre, bourse)}</p>
          </>
        ) : dernier ? (
          <p className="fiche__nom fiche__achete"><Icone nom="coche" />Acheté{"\u00A0"}: {OBJET[dernier].nom}</p>
        ) : rienAPrendre ? (
          <p className="fiche__effet">{raisonGenerale(action.offres)}</p>
        ) : (
          <JaugeBlink joueur={{ ...moi, pieces: bourse }} />
        )}
      </div>
      <div className="duo">
        <Bouton variante="secondaire" taille="moyen" etat={enCours === "fermer" ? "attente" : "repos"} disabled={enCours !== null} onClick={() => envoyer("fermer", { type: "station_fermer" })}>
          {ensuite ? "Continuer" : achats.liste.length > 0 ? "J’ai fini" : "Rien pour moi"}
        </Bouton>
        {plein && prive.inventaire.length > 0 ? (
          <Bouton onClick={() => setJette(true)}>Jeter un objet</Bouton>
        ) : rienAPrendre ? null : (
          <Bouton
            etat={enCours !== null && enCours !== "fermer" ? "attente" : "repos"}
            disabled={!offre?.achetable || enCours !== null}
            aria-label={offre ? `Acheter ${OBJET[offre.objet].nom}, ${pluriel(offre.prix, "pièce", "pièces")}` : "Acheter"}
            onClick={() => {
              if (!offre) return;
              vibrer([15, 30, 40]);
              surDemande(offre);
              envoyer(offre.objet, { type: "station_acheter", objet: offre.objet });
              setChoisi(null);
            }}
          >
            Acheter
          </Bouton>
        )}
      </div>
    </EcranAction>
  );
}
