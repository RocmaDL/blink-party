"use client";

// Deux questions qui arrivent en chemin : acheter le Blink, et s’arrêter dans un lieu. On répond toujours, rien n’est automatique.

import { useContext, type ReactNode } from "react";
import type { ActionAttendue, EtatPublic, JoueurPublic } from "@blink/shared";
import { DemandeAction, Moi, PionJoueur } from "../composants";
import { Blink, type Regard } from "../da";
import { pluriel } from "../lib/format";
import { Achat, LienContexte, useEnvoi, vibrer } from "./commun";
import { IconeCase } from "./IconeCase";
import { effetCase } from "./parcours";
import { LIEU_DE_HALTE, NOM_LIEU } from "./tour";

type Action<T extends ActionAttendue["type"]> = Extract<ActionAttendue, { type: T }>;

/** La scène d’une demande : mon pion, les pieds derrière la feuille, tourné vers ce dont il est question. */
export function Devant({ regard = "droite", children }: { regard?: Regard; children: ReactNode }) {
  const moi = useContext(Moi);
  return (
    <div className="devant">
      {moi && <span className="devant__pion" aria-hidden="true"><PionJoueur joueur={moi} regard={regard} /></span>}
      <span className="devant__chose">{children}</span>
    </div>
  );
}

/** Le Blink est là, et j’ai de quoi le payer : ce qu’il coûte, ce qu’il me restera. */
export function AchatBlink({ action, etat, moi }: { action: Action<"blink">; etat: EtatPublic; moi: JoueurPublic }) {
  const { enLigne } = useContext(LienContexte);
  const cle = `blink:${etat.tour}:${etat.plateau.caseBlink}:${moi.blinks}`;
  const { enCours, envoyer } = useEnvoi(cle);
  const repondre = (acheter: boolean) => {
    vibrer(acheter ? [15, 30, 40] : 10);
    envoyer(acheter ? "oui" : "non", { type: "repondre_blink", acheter });
  };
  const prix = pluriel(action.prix, "pièce", "pièces");
  return (
    <DemandeAction
      cle={cle}
      inerte={!enLigne}
      titre={<>Tu veux ce Blink<span className="sr-only"> pour {prix}</span>{"\u00A0"}?</>}
      visuel={<Devant regard="haut"><Blink largeur={200} demo /></Devant>}
      principal={{
        libelle: <Achat mot="Acheter" prix={action.prix} reste={action.reste} />,
        etiquette: `Acheter le Blink, ${prix}`, blink: true, appelle: true, etat: enCours === "oui" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => repondre(true),
      }}
      secondaire={{ libelle: "Laisser", etat: enCours === "non" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => repondre(false) }}
    >
      <p className="sr-only">Tu as {pluriel(action.pieces, "pièce", "pièces")}, il t’en restera {action.reste}.{moi.blinks === 0 && " Ce serait ton premier."}</p>
    </DemandeAction>
  );
}

/** Un lieu sur ma route : y entrer, ou continuer sans la scène. */
export function Halte({ action, etat, moi }: { action: Action<"halte">; etat: EtatPublic; moi: JoueurPublic }) {
  const { enLigne } = useContext(LienContexte);
  const cle = `halte:${etat.tour}:${etat.halte?.caseId ?? action.lieu}:${etat.pasRestants}`;
  const { enCours, envoyer } = useEnvoi(cle);
  const type = LIEU_DE_HALTE[action.lieu];
  const repondre = (entrer: boolean) => {
    vibrer(10);
    envoyer(entrer ? "oui" : "non", { type: "repondre_halte", entrer });
  };
  return (
    <DemandeAction
      cle={cle}
      inerte={!enLigne}
      titre={<span className="titre-long">{action.enPassant ? "Tu passes devant" : "Te voilà devant"} {NOM_LIEU[type]}</span>}
      phrase={effetCase(type, { citerne: 0, crepuscule: false, prixBlink: moi.prixBlink ?? etat.plateau.prixBlink })}
      visuel={<Devant><IconeCase type={type} taille={180} /></Devant>}
      principal={{ libelle: "Entrer", etat: enCours === "oui" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => repondre(true) }}
      secondaire={{ libelle: "Passer", etat: enCours === "non" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => repondre(false) }}
    />
  );
}
