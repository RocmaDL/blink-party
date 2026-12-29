"use client";

// Attente du dé d’ordre, à la télé. Le début de partie lui-même est un film (PresentationTele.tsx).

import type { CSSProperties } from "react";
import type { EtatPublic } from "@blink/shared";
import { Pion } from "../da";

/** Calque « Qui commence ? » : une carte par joueur, « lancé » d’après `aAgi`. Pas de compte à rebours : on attend chacun. */
export function QuiJoueEnPremier({ etat }: { etat: EtatPublic }) {
  return (
    <div className="jeu-calque">
      <div className="tele-ecran intro-tele intro--ordre">
        <h1 className="t-titre">Qui commence{"\u00A0"}?</h1>
        <p className="t-consigne t-doux">Le plus haut commence. Lance ton dé sur ton téléphone.</p>
        <ul className="intro__cartes">
          {etat.joueurs.map((j) => (
            <li key={j.id} className={`intro__carte ${j.aAgi ? "intro__carte--pret" : ""}`} style={{ ["--joueur" as string]: `var(--j-${j.couleur})` } as CSSProperties}>
              <Pion astre={j.astre} couleur={j.couleur} taille={96} vivant={false} />
              <span className="intro__pseudo">{j.pseudo}</span>
              <span className="intro__etat">
                {j.aAgi ? (
                  <>
                    <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    Lancé
                  </>
                ) : (
                  "En attente"
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
