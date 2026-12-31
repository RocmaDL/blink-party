"use client";

import { useContext, useEffect, useState } from "react";
import { dureeMs, type ActionAttendue, type EtatPrive, type EtatPublic, type IdObjet, type JoueurPublic } from "@blink/shared";
import { Choix, DemandeAction, EcranCentre, Icone } from "../composants";
import { Blink, De } from "../da";
import { pluriel } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { phraseBlink, phraseRaccourci, plateauDe, versLeBlink } from "./CartePartie";
import type { Cliche } from "./carte";
import { ImageObjet, LienContexte, rappelEvenement, useEnvoi } from "./commun";
import { BoutonDe, Cube } from "./De3D";
import { FicheObjet } from "./FicheObjet";
import { tarifPousse } from "./parcours";
import { objetsDuTour, raisonGraine } from "./tour";

/** De vraies faces à toucher ; le chiffre seul pour les lecteurs d’écran. */
const VALEURS = [1, 2, 3, 4, 5, 6].map((v) => ({ valeur: v, libelle: <><span className="face" aria-hidden="true"><De valeur={v} taille={44} /></span><span className="sr-only">{v}</span></> }));

/** À la télé, le dé ralentit et s’arrête vers 58 % de `rythme.de`. À 75 %, tout le monde l’a vu : le téléphone peut le dire. */
const RETARD_RESULTAT = 0.75;

/** Le résultat attend que le dé se soit posé sur la télé. Le compte part à l’arrivée de la valeur, même si l’écran est là avant. */
function useResultat(valeur: number | null, retardMs: number): number | null {
  const [vu, setVu] = useState<number | null>(retardMs ? null : valeur);
  useEffect(() => {
    if (valeur === null) return;
    const id = setTimeout(() => setVu(valeur), retardMs);
    return () => clearTimeout(id);
  }, [valeur, retardMs]);
  return valeur === null ? null : vu;
}

/** `face` : le dé se montre avec ses points (ordre de passage), pas avec un chiffre. */
function Resultat({ valeur, retardMs, nom, face = false }: { valeur: number | null; retardMs: number; nom: string; face?: boolean }) {
  const vu = useResultat(valeur, retardMs);
  return (
    <span className="de-pose">
      {vu === null ? (
        <span className="de-pose__attente" role="img" aria-label="Le dé roule"><i /><i /><i /></span>
      ) : (
        <span className={face ? "de-pose__valeur de-pose__valeur--face" : "de-pose__valeur"} role="img" aria-label={`${nom}\u00A0: ${vu}`}>{face ? <De valeur={vu} taille={132} /> : vu}</span>
      )}
    </span>
  );
}

// ---------- Dé d’ordre de passage (début de partie) ----------

export function DeOrdre({ etat, prive }: { etat: EtatPublic; prive: EtatPrive }) {
  const { enLigne } = useContext(LienContexte);
  const attendu = prive.actionAttendue?.type === "de_ordre";
  // Relance après une égalité : toute nouvelle demande, ou tout nouveau tirage pendant qu’on attend, réarme le dé.
  const cle = `${attendu}:${prive.deTire}:${etat.ordre.length}`;
  const { enCours, envoyer } = useEnvoi(cle);
  if (attendu) {
    return (
      <DemandeAction cle={cle} inerte={!enLigne} phrase={"Qui commence\u00A0?"} detail={prive.deTire !== null ? "Égalité\u00A0: relance ton dé." : "Le plus haut commence."}>
        <div className="demande-de"><BoutonDe neutre nom="Lancer le dé d’ordre" parti={enCours !== null} surLancer={() => envoyer("de", { type: "lancer_de" })} /></div>
      </DemandeAction>
    );
  }
  return (
    <EcranCentre variante="envoye" titre={"Qui commence\u00A0?"} geant={prive.deTire === null ? undefined : <Resultat valeur={prive.deTire} retardMs={0} nom="Ton dé" face />} note="Regarde la télé">
      <span className="sr-only">Les autres lancent encore</span>
    </EcranCentre>
  );
}

// ---------- À toi de jouer : objet facultatif, puis le dé ----------

/** Mes objets jouables, en cartes, et le dé. Toucher une carte montre l’objet en grand et range le dé : un geste à la fois. */
export function MonTour({ etat, prive, moi, action, montre }: { etat: EtatPublic; prive: EtatPrive; moi: JoueurPublic; action: Extract<ActionAttendue, { type: "mon_tour" }>; montre: Cliche }) {
  const { enLigne } = useContext(LienContexte);
  const [choisi, setChoisi] = useState<number | null>(null);
  const [valeur, setValeur] = useState<number | null>(null);
  const lance = action.deJaLance;
  // Un objet joué quitte le sac : il se referme, le dé revient.
  const sac = prive.inventaire.join();
  const [sacAvant, setSacAvant] = useState(sac);
  if (sac !== sacAvant) {
    setSacAvant(sac);
    setChoisi(null);
    setValeur(null);
  }
  // La Graine est toujours là, avec sa raison quand la case ne va pas.
  const plateau = plateauDe(etat);
  const objets = objetsDuTour(action, prive.inventaire, raisonGraine(plateau, moi.position, etat.plateau.pousses ?? []));
  const vu = choisi === null ? null : (objets[choisi] ?? null);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${lance}:${prive.inventaire.join()}:${action.objetsUtilisables.join()}`);

  if (lance) {
    // Frappé, mais les autres parient encore : le serveur garde le dé, cinq secondes au plus.
    if (etat.etape === "choix" && prive.deTire === null) {
      return <EcranCentre variante="envoye" titre="Ton dé attend" geant={<span className="de-pose"><Cube /></span>} note="Les autres parient" />;
    }
    return (
      <EcranCentre variante="envoye" titre="Regarde la télé" geant={<Resultat valeur={prive.deTire} retardMs={dureeMs("de") * RETARD_RESULTAT} nom="Ton dé" />}>
        <span className="sr-only">Ton dé est parti</span>
      </EcranCentre>
    );
  }

  const jouer = (id: IdObjet) => envoyer(id, { type: "utiliser_objet", objet: id, ...(id === "de_choisi" && valeur ? { valeur } : {}) });
  const blink = versLeBlink(etat, montre, moi.id);
  // Le raccourci parle du dé : devant la Graine, sa place va au péage.
  const details = vu?.id === "graine" ? [] : [rappelEvenement(etat), phraseRaccourci(etat, montre, moi)].filter(Boolean);
  const verbe = vu?.id === "graine" ? "Planter" : "Utiliser";
  return (
    <DemandeAction
      cle={`tour:${etat.tour}`}
      variante={objets.length > 0 ? "serree" : "ample"}
      inerte={!enLigne}
      phrase={
        <>
          <span className="sr-only">{objets.length > 0 ? "Joue un objet, ou lance ton dé" : "Lance ton dé"}</span>
          {blink && <span className="vers-blink" role="img" aria-label={phraseBlink(blink)}><Blink largeur={46} />{pluriel(blink.cases, "case", "cases")}{blink.arriere && " derrière"}</span>}
        </>
      }
      detail={details.length > 0 ? details.map((d) => `${d}.`).join(" ") : undefined}
      principal={vu ? { libelle: vu.id === "de_choisi" && valeur ? `Faire un ${valeur}` : verbe, etiquette: `${verbe} ${OBJET[vu.id].nom}`, etat: enCours === vu.id ? "attente" : "repos", desactivee: vu.raison !== null || (vu.id === "de_choisi" && !valeur), surAppui: () => jouer(vu.id) } : undefined}
      secondaire={vu ? { libelle: "Le garder", desactivee: enCours !== null, surAppui: () => setChoisi(null) } : undefined}
    >
      {vu ? (
        <div className="objet-vu">
          <ImageObjet id={vu.id} taille={150} />
          <h2>{OBJET[vu.id].nom}</h2>
          {/* Six faces à toucher disent déjà « de 1 à 6 ». */}
          <p className={vu.id === "de_choisi" ? "sr-only" : undefined}>{OBJET[vu.id].effet}{vu.id === "graine" && plateau && ` Péage\u00A0: ${tarifPousse(etat, plateau)}.`}</p>
          {vu.raison && <p className="objet__refus"><Icone nom="alerte" />{vu.raison}</p>}
          {vu.id === "de_choisi" && <Choix etiquette="Valeur du dé" options={VALEURS} valeur={valeur} surChoix={setValeur} colonnes={3} />}
        </div>
      ) : (
        <>
          {objets.length > 0 && (
            <div className="objets" role="group" aria-label="Jouer un objet avant le dé">
              {objets.map(({ id, raison }, i) => (
                <FicheObjet
                  key={`${id}-${i}`}
                  id={id}
                  refus={raison}
                  refusVisible
                  desactivee={enCours !== null}
                  surAppui={() => {
                    setChoisi(i);
                    setValeur(null);
                  }}
                />
              ))}
            </div>
          )}
          <div className={`demande-de ${objets.length > 0 ? "demande-de--serre" : ""}`}><BoutonDe nom="Lancer le dé" parti={enCours === "de"} surLancer={() => envoyer("de", { type: "lancer_de" })} /></div>
        </>
      )}
    </DemandeAction>
  );
}
