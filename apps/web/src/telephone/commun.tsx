"use client";

import type { CSSProperties, ReactNode } from "react";
import type { EtatPublic, JoueurPublic } from "@blink/shared";
import { Blink, Casquette, Piece, Pion } from "../da";

export function styleJoueur(couleur: JoueurPublic["couleur"] | null): CSSProperties {
  return { ["--joueur" as string]: couleur ? `var(--j-${couleur})` : "var(--j-ciel)" } as CSSProperties;
}

export function Entete({ joueur, etat, capitaine }: { joueur: JoueurPublic; etat: EtatPublic; capitaine: boolean }) {
  return (
    <header className="bp-entete">
      <Pion astre={joueur.astre} couleur={joueur.couleur} taille={44} vivant={false} />
      <span className="bp-entete__pseudo" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {joueur.pseudo}
        {capitaine && <Casquette taille={30} />}
      </span>
      {etat.phase !== "lobby" && etat.phase !== "ordre_passage" && etat.tour > 0 && <span className="bp-entete__tour">Tour {etat.tour}{" / "}{etat.reglages.toursTotal}</span>}
    </header>
  );
}

export function Compteurs({ joueur }: { joueur: JoueurPublic }) {
  return (
    <div className="tel__compteurs" aria-label="Tes compteurs">
      <div className="bp-compteur">
        <span className="bp-compteur__nom">Blinks</span>
        <span className="bp-compteur__valeur"><Blink largeur={34} />{joueur.blinks}</span>
      </div>
      <div className="bp-compteur">
        <span className="bp-compteur__nom">Pièces</span>
        <span className="bp-compteur__valeur"><Piece taille={30} />{joueur.pieces}</span>
      </div>
      <div className="bp-compteur">
        <span className="bp-compteur__nom">Rang</span>
        <span className="bp-compteur__valeur">{joueur.rang || "–"}</span>
      </div>
    </div>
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
