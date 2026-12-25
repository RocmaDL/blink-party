"use client";

// La pause, posée par le Capitaine ou par l’outil de secours (outils/secours), et ce que les joueurs voient quand cet outil
// intervient : les corrections annoncées à la télé, l’écran d’un joueur confié à un bot.

import type { EtatPublic, JoueurPublic } from "@blink/shared";
import { Bouton, EcranCentre, Message } from "../composants";
import { peutReprendre, phrasePause } from "../lib/capitaine";
import "../styles/secours.css";

/** Au-delà, les plus anciennes laissent la place : la télé n’est pas un journal. */
const ANNONCES_MONTREES = 3;

export function PauseTele({ etat }: { etat: EtatPublic }) {
  if (!etat.pause) return null;
  return (
    <div className="secours-pause-tele" role="status">
      <EcranCentre titre="Partie en pause">{phrasePause(etat)}</EcranCentre>
    </div>
  );
}

/** Une ligne par correction, par-dessus tous les écrans de la télé. */
export function AnnoncesSecours({ etat }: { etat: EtatPublic }) {
  const annonces = etat.annoncesSecours ?? [];
  if (annonces.length === 0) return null;
  const debut = Math.max(0, annonces.length - ANNONCES_MONTREES);
  return (
    <div className={etat.pause ? "secours-annonces secours-annonces--pause" : "secours-annonces"}>
      {annonces.slice(debut).map((texte, i) => (
        <Message key={`${debut + i}-${texte}`}>{texte}</Message>
      ))}
    </div>
  );
}

export function PauseTelephone({ etat, moi, reprendre }: { etat: EtatPublic; moi: string | null; reprendre: () => void }) {
  if (!etat.pause) return null;
  const main = peutReprendre(etat, moi);
  return (
    <div className="secours-pause-tel">
      <div className="secours-pause-tel__texte" role="status">
        <EcranCentre titre="Partie en pause" note="Tous les chronos sont arrêtés.">{main ? "Relance quand tout le monde est prêt." : phrasePause(etat)}</EcranCentre>
      </div>
      {main && <div className="secours-pause-tel__bas"><Bouton large onClick={reprendre}>Reprendre la partie</Bouton></div>}
    </div>
  );
}

export function ConfieTelephone({ moi }: { moi: JoueurPublic | null }) {
  return (
    <EcranCentre variante="intro" titre="Un bot joue à ta place" note="Regarde la télé" {...(moi ? { joueur: moi } : {})}>
      Tu gardes tes pièces, tes Blinks et tes objets. Tu reprendras la main bientôt.
    </EcranCentre>
  );
}
