"use client";

// Deux questions qui arrivent en chemin : acheter le Blink, et s’arrêter dans un lieu. On répond toujours, rien n’est automatique.

import { useContext } from "react";
import type { ActionAttendue, EtatPublic, JoueurPublic } from "@blink/shared";
import { DemandeAction, Icone } from "../composants";
import { Blink, Piece } from "../da";
import { pluriel } from "../lib/format";
import { LienContexte, Prix, useEnvoi, vibrer } from "./commun";
import { IconeCase } from "./IconeCase";
import { effetCase } from "./parcours";
import { LIEU_DE_HALTE, NOM_LIEU, phraseApresStation } from "./tour";

type Action<T extends ActionAttendue["type"]> = Extract<ActionAttendue, { type: T }>;

/** Le Blink est là, et j’ai de quoi le payer : ce qu’il coûte, ce qu’il me restera. */
export function AchatBlink({ action, etat, moi }: { action: Action<"blink">; etat: EtatPublic; moi: JoueurPublic }) {
  const { enLigne } = useContext(LienContexte);
  const cle = `blink:${etat.tour}:${etat.plateau.caseBlink}:${moi.blinks}`;
  const { enCours, envoyer } = useEnvoi(cle);
  const repondre = (acheter: boolean) => {
    vibrer(acheter ? [15, 30, 40] : 10);
    envoyer(acheter ? "oui" : "non", { type: "repondre_blink", acheter });
  };
  return (
    <DemandeAction
      cle={cle}
      inerte={!enLigne}
      phrase={`Tu veux ce Blink pour ${pluriel(action.prix, "pièce", "pièces")}\u00A0?`}
      detail={moi.blinks === 0 ? "Ce serait ton premier." : `Tu en as déjà ${moi.blinks}.`}
      visuel={<span className="demande-blink"><Blink largeur={200} demo /></span>}
      principal={{ libelle: <>Acheter<Prix n={action.prix} /></>, etiquette: `Acheter le Blink, ${pluriel(action.prix, "pièce", "pièces")}`, blink: true, etat: enCours === "oui" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => repondre(true) }}
      secondaire={{ libelle: "Laisser", etat: enCours === "non" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => repondre(false) }}
    >
      <p className="avant-apres" role="img" aria-label={`Tu as ${pluriel(action.pieces, "pièce", "pièces")}, il t’en restera ${action.reste}`}>
        <span>Tu as<b><Piece taille={26} />{action.pieces}</b></span>
        <Icone nom="droite" taille={26} />
        <span>Il te reste<b><Piece taille={26} />{action.reste}</b></span>
      </p>
    </DemandeAction>
  );
}

/** Un lieu sur ma route : y entrer, ou continuer sans la scène. */
export function Halte({ action, etat, moi }: { action: Action<"halte">; etat: EtatPublic; moi: JoueurPublic }) {
  const { enLigne } = useContext(LienContexte);
  const cle = `halte:${etat.tour}:${etat.halte?.caseId ?? action.lieu}:${etat.pasRestants}`;
  const { enCours, envoyer } = useEnvoi(cle);
  const type = LIEU_DE_HALTE[action.lieu];
  const ensuite = action.enPassant ? phraseApresStation(etat.pasRestants) : null;
  const repondre = (entrer: boolean) => {
    vibrer(10);
    envoyer(entrer ? "oui" : "non", { type: "repondre_halte", entrer });
  };
  return (
    <DemandeAction
      cle={cle}
      inerte={!enLigne}
      phrase={`${action.enPassant ? "Tu passes devant" : "Te voilà devant"} ${NOM_LIEU[type]}`}
      detail={effetCase(type, { citerne: 0, crepuscule: false, prixBlink: moi.prixBlink ?? etat.plateau.prixBlink })}
      visuel={<IconeCase type={type} taille={140} />}
      principal={{ libelle: "Entrer", etat: enCours === "oui" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => repondre(true) }}
      secondaire={{ libelle: "Passer", etat: enCours === "non" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => repondre(false) }}
    >
      {ensuite && <p className="demande-note">{ensuite}</p>}
    </DemandeAction>
  );
}
