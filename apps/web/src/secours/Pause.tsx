"use client";

// La pause, posée par le Capitaine ou par l’outil de secours (outils/secours), et ce que les joueurs voient quand cet outil
// intervient : les corrections annoncées à la télé, l’écran d’un joueur confié à un bot.

import type { CSSProperties } from "react";
import type { EtatPublic, JoueurPublic } from "@blink/shared";
import { Annonce, Bouton, Colline, EcranCentre, Presence } from "../composants";
import { useFileAnnonces } from "../lib/annonces";
import { peutReprendre, phrasePause } from "../lib/capitaine";
import "../styles/secours.css";

/** Toute la table dort debout, en attendant. */
export function PauseTele({ etat }: { etat: EtatPublic }) {
  if (!etat.pause) return null;
  return (
    <div className="secours-pause-tele" data-sol="lilas" role="status">
      <h1 className="tele-titre">Partie en pause</h1>
      <p className="tele-consigne">{phrasePause(etat)}</p>
      <Colline joueurs={etat.joueurs} regard="dort" />
      {/* Un dormeur sur deux ronfle. */}
      <div className="secours-pause-tele__reves" aria-hidden="true">
        {etat.joueurs.map((j, i) => i % 2 === 0 && <i key={j.id} style={{ left: `${(100 * (i + 0.5)) / etat.joueurs.length}%`, "--retard": `${(i * 0.7) % 3}s` } as CSSProperties}>z</i>)}
      </div>
    </div>
  );
}

const AUCUNE: readonly string[] = [];

/** Les corrections, l’une après l’autre, par-dessus tous les écrans de la télé. */
export function AnnoncesSecours({ etat }: { etat: EtatPublic }) {
  const annonce = useFileAnnonces(etat.annoncesSecours ?? AUCUNE);
  // « Correction : Lou récupère 10 pièces. » : seul ce qui change se lit à l’écran, le mot reste pour les lecteurs d’écran.
  const [, mot, reste] = /^(Correction\s*:\s*)?(.*)$/s.exec(annonce?.texte ?? "") ?? [];
  return (
    <div className={etat.pause ? "secours-annonces secours-annonces--pause" : "secours-annonces"}>
      <Presence>{annonce && <Annonce key={annonce.id} titre={<><span className="sr-only">{mot}</span>{reste && reste.charAt(0).toUpperCase() + reste.slice(1)}</>} />}</Presence>
    </div>
  );
}

export function PauseTelephone({ etat, moi, reprendre }: { etat: EtatPublic; moi: string | null; reprendre: () => void }) {
  const main = peutReprendre(etat, moi);
  return (
    <Presence>
      {etat.pause && (
        <div className="secours-pause-tel" role="status">
          <EcranCentre variante="intro" titre="Partie en pause" bas={main && <Bouton large onClick={reprendre}>Reprendre la partie</Bouton>}>{main ? "Relance quand tout le monde est prêt." : phrasePause(etat)}</EcranCentre>
        </div>
      )}
    </Presence>
  );
}

export function ConfieTelephone({ moi }: { moi: JoueurPublic | null }) {
  return (
    <EcranCentre variante="intro" titre="Un bot joue à ta place" {...(moi ? { joueur: moi } : {})}>
      Tu reprends bientôt la main.<span className="sr-only"> Regarde la télé.</span>
    </EcranCentre>
  );
}
