"use client";

import { useCallback, useContext, useEffect, useState } from "react";
import type { ActionAttendue, EtatPrive, EtatPublic, IdObjet, JoueurPublic, OffreStation } from "@blink/shared";
import { Bouton, DemandeAction } from "../composants";
import { pluriel } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { Achat, LienContexte, Prix, useEnvoi, vibrer } from "./commun";
import { FicheObjet, PLACES, Sac } from "./FicheObjet";
import { phraseApresStation } from "./tour";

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
 * Les achats sont réglés à la fermeture de la boutique : jusque-là, ni la bourse ni l’inventaire ne bougent dans l’état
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
      /* stockage refusé : seul un rechargement dans la boutique s’en ressent */
    }
  }, [cle, restants, achats, ferme]);
  const demander = useCallback((o: OffreStation) => setMemo((m) => ({ ...m, demande: o })), []);
  return { achats: memo.cle === cle && cle ? memo.achats : AUCUN, demander };
}

/** Pourquoi cet objet ne se prend pas, avec ce qu’il faudrait. */
function raisonRefus(o: OffreStation, bourse: number): string | null {
  if (o.achetable) return null;
  if (o.raison === "Épuisé") return "Il n’en reste plus.";
  if (o.raison === "Inventaire plein") return "Ton sac est plein. Jette un objet pour lui faire une place.";
  if (/achats/.test(o.raison ?? "")) return `${o.raison}.`;
  return o.prix > bourse ? `Il te manque ${pluriel(o.prix - bourse, "pièce", "pièces")}.` : `${o.raison ?? "Pas disponible"}.`;
}

/** Ce que je peux prendre d’abord, l’épuisé en dernier ; dans chaque groupe, l’ordre de l’étal de la télé. */
const ranger = (offres: readonly OffreStation[]): OffreStation[] => {
  const rang = (o: OffreStation) => (o.achetable ? 0 : o.raison === "Épuisé" ? 2 : 1);
  return [...offres].sort((a, b) => rang(a) - rang(b));
};

/** L’étal : chaque objet dit à quoi il sert. On en touche un pour le voir en grand, ici et sur la télé, puis on l’achète. */
export function Station({ action, moi, prive, etat, achats, surDemande }: { action: ActionStation; moi: JoueurPublic; prive: EtatPrive; etat: EtatPublic; achats: Achats; surDemande: (o: OffreStation) => void }) {
  const { enLigne, envoyer: dire } = useContext(LienContexte);
  const [choisi, setChoisi] = useState<IdObjet | null>(null);
  const [jette, setJette] = useState(false);
  const [aJeter, setAJeter] = useState<number | null>(null);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${action.achatsRestants}:${prive.inventaire.join()}`);
  const bourse = moi.pieces - achats.depense;
  // Les achats rejoignent le sac à la fermeture : on les y montre tout de suite.
  const sac = [...prive.inventaire, ...achats.liste].slice(0, PLACES);
  const cle = `station:${etat.tour}:${etat.joueurActifId}:${jette}`;
  // La boutique s’ouvre aussi quand le pion ne fait que passer : le joueur doit savoir que son tour continue.
  const ensuite = phraseApresStation(etat.pasRestants);

  // La télé montre l’objet que je regarde : la table donne son avis.
  const regarder = (objet: IdObjet | null) => {
    setChoisi(objet);
    if (enLigne) dire("action", { type: "station_regarder", objet });
  };

  if (jette && prive.inventaire.length > 0) {
    const jete = aJeter === null ? undefined : prive.inventaire[aJeter];
    const fermer = () => {
      setJette(false);
      setAJeter(null);
    };
    return (
      <DemandeAction
        cle={cle}
        variante="serree"
        inerte={!enLigne}
        titre={"Quel objet jeter\u00A0?"}
        phrase="Il est perdu pour de bon."
        regard="decu"
        principal={{ libelle: "Jeter", etiquette: jete ? `Jeter ${OBJET[jete].nom}` : "Choisis un objet", desactivee: !jete || enCours !== null, surAppui: () => { if (jete) envoyer("jeter", { type: "jeter_objet", objet: jete }); fermer(); } }}
        secondaire={{ libelle: "Annuler", surAppui: fermer }}
      >
        <div className="objets objets--choix" role="group" aria-label="Tes objets">
          {prive.inventaire.map((id, i) => <FicheObjet key={`${id}-${i}`} id={id} choisi={aJeter === i} surAppui={() => setAJeter(aJeter === i ? null : i)} />)}
        </div>
      </DemandeAction>
    );
  }

  const dernier = achats.liste.at(-1);
  const plein = action.offres.some((o) => o.raison === "Inventaire plein");
  return (
    <DemandeAction
      cle={cle}
      variante="serree"
      inerte={!enLigne}
      titre="La boutique"
      phrase={plein ? "Ton sac est plein\u00A0: jette un objet pour en acheter un." : undefined}
      // Mes trois places, sous le titre : ce que j’achète y saute. La bourse est juste au-dessus, dans l’en-tête.
      detail={
        <span className="etal__sac">
          <Sac objets={sac} />
          {prive.inventaire.length > 0 && sac.length >= PLACES && <Bouton variante="secondaire" taille="compact" disabled={enCours !== null} onClick={() => setJette(true)}>Jeter</Bouton>}
          <span className="sr-only">Tu as {pluriel(bourse, "pièce", "pièces")}.{ensuite && ` ${ensuite}.`}</span>
        </span>
      }
      regard={dernier ? "clin" : action.offres.some((o) => o.achetable) ? "bas" : "decu"}
      secondaire={{ libelle: ensuite ? "Continuer" : achats.liste.length > 0 ? "J’ai fini" : "Rien pour moi", etat: enCours === "fermer" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => envoyer("fermer", { type: "station_fermer" }) }}
    >
      <p className="sr-only" role="status">{dernier && `${OBJET[dernier].nom}\u00A0: c’est à toi`}</p>
      <div className="objets objets--etal" role="group" aria-label="Les objets de la boutique">
        {ranger(action.offres).map((o) => {
          const refus = raisonRefus(o, bourse);
          const epuise = o.raison === "Épuisé";
          const remise = o.prixInitial !== undefined && o.prixInitial > o.prix;
          return (
            <FicheObjet
              key={o.objet}
              id={o.objet}
              ouverte={o.objet === choisi}
              refus={refus}
              refusVisible={!epuise && o.raison !== "Inventaire plein"}
              desactivee={enCours !== null}
              etiquette={`${OBJET[o.objet].nom}, ${epuise ? "épuisé" : pluriel(o.prix, "pièce", "pièces")}. ${OBJET[o.objet].effet}${refus && !epuise ? ` ${refus}` : ""}`}
              fin={epuise ? <span className="objet__epuise">Épuisé</span> : <span className="objet__prix">{remise && <s>{o.prixInitial}</s>}<Prix n={o.prix} /></span>}
              surAppui={() => regarder(o.objet === choisi ? null : o.objet)}
            >
              {refus === null && (
                <Bouton
                  large
                  etat={enCours === o.objet ? "attente" : "repos"}
                  disabled={enCours !== null}
                  aria-label={`Acheter ${OBJET[o.objet].nom}, ${pluriel(o.prix, "pièce", "pièces")}`}
                  onClick={() => {
                    vibrer([15, 30, 40]);
                    surDemande(o);
                    envoyer(o.objet, { type: "station_acheter", objet: o.objet });
                    setChoisi(null);
                  }}
                >
                  <Achat mot="Acheter" prix={o.prix} reste={bourse - o.prix} />
                </Bouton>
              )}
            </FicheObjet>
          );
        })}
      </div>
    </DemandeAction>
  );
}
