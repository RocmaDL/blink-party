"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import type { EtatPublic, JoueurPublic } from "@blink/shared";
import { Blink, Casquette, Piece, Pion } from "../da";
import { rangOrdinal } from "../lib/format";

export function styleJoueur(couleur: JoueurPublic["couleur"] | null): CSSProperties {
  return { ["--joueur" as string]: couleur ? `var(--j-${couleur})` : "var(--j-ciel)" } as CSSProperties;
}

export function Entete({ joueur, capitaine, actions, compteurs }: { joueur: JoueurPublic; etat?: EtatPublic; capitaine: boolean; actions?: ReactNode; compteurs?: ReactNode }) {
  return (
    <header className={`bp-entete bp-entete--menu ${compteurs ? "bp-entete--jeu" : ""}`}>
      <Pion astre={joueur.astre} couleur={joueur.couleur} taille={40} vivant={false} />
      <span className="bp-entete__identite">
        <span className="bp-entete__pseudo">{joueur.pseudo}</span>
        {capitaine && <Casquette taille={26} />}
      </span>
      <span className="bp-entete__droite">
        {compteurs}
        {actions}
      </span>
    </header>
  );
}

/** Compteurs sans étiquettes visibles : Blink, pièce, rang. Les noms restent dans les étiquettes accessibles. */
export function Compteurs({ joueur }: { joueur: JoueurPublic }) {
  return (
    <span className="tel__compteurs" role="group" aria-label="Tes compteurs">
      <span className="bp-compteur" role="img" aria-label={`Blinks : ${joueur.blinks}`}>
        <Blink largeur={26} />{joueur.blinks}
      </span>
      <span className="bp-compteur" role="img" aria-label={`Pièces : ${joueur.pieces}`}>
        <Piece taille={22} />{joueur.pieces}
      </span>
      <span className="bp-compteur" role="img" aria-label={joueur.rang ? `Rang : ${joueur.rang}` : "Rang : aucun"}>
        {joueur.rang ? rangOrdinal(joueur.rang) : "–"}
      </span>
    </span>
  );
}

export function MessageErreur({ children }: { children: ReactNode }) {
  return (
    <p className="erreur-tel" role="alert">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M12 3 2.5 20h19Z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M12 10v5M12 17.5v.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span>{children}</span>
    </p>
  );
}

/** Notion en cours d’affichage sur la télé, fournie seulement au joueur concerné (le joueur actif). */
export const NotionContexte = createContext<{ texte: string; premiere: boolean } | null>(null);

/** Phrase de la notion, sous le titre de l’étape : trois niveaux de lecture, sans défilement. */
export function NotionTel() {
  const notion = useContext(NotionContexte);
  if (!notion) return null;
  return (
    <p className={`notion-tel ${notion.premiere ? "" : "notion-tel--rappel"}`} role="status">
      {notion.texte}
    </p>
  );
}
