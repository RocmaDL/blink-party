"use client";

// Les outils du dessinateur : huit crayons plantés, la gomme, trois épaisseurs, annuler, tout effacer.
// Cibles de 48 px au moins, 8 px entre deux. L’outil choisi change de fond et sort de terre : la couleur ne parle pas seule.
import { useEffect, useState, type ReactNode } from "react";
import { TRAIT_GOMME } from "@blink/shared";
import { CRAYONS, NOMS_TAILLES } from "./palette";
import "./telephone-trait.css";

interface PropsTelephoneOutil {
  etiquette: string;
  surAppui: () => void;
  /** Pour un outil qui se choisit ; absent pour une action. */
  choisi?: boolean;
  inactif?: boolean;
  genre?: "crayon" | "taille" | "tour" | "effacer";
  children: ReactNode;
}

function TelephoneOutil({ etiquette, surAppui, choisi, inactif = false, genre, children }: PropsTelephoneOutil) {
  return (
    // biblio-ok: une case d’outil de 48 px qui montre un dessin et reste choisie ; ni Bouton (action en relief) ni Choix (réponse écrite)
    <button type="button" className={`tpt-outil${genre ? ` tpt-outil--${genre}` : ""}`} aria-label={etiquette} aria-pressed={choisi} aria-disabled={inactif || undefined} onClick={() => !inactif && surAppui()}>
      {children}
    </button>
  );
}

const Croquis = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const EPAISSEURS = [3, 7, 14];
const Vague = ({ taille }: { taille: number }) => <path d="M11 30Q17 14 24 24T37 18" strokeWidth={EPAISSEURS[taille]} />;

/** Un crayon planté, la mine en l’air. */
function Mine({ jeton }: { jeton: string }) {
  return (
    <svg className="tpt-mine" viewBox="0 0 48 48" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round">
        <path d="M14 60V24L24 6l10 18v36Z" fill="var(--c-lampe)" />
        <path d="M14 60V25q5 5 10 0 5 5 10 0v35Z" fill={`var(${jeton})`} />
        <path d="M20 13.2 24 6l4 7.2q-4 2.4-8 0Z" fill={`var(${jeton})`} />
      </g>
    </svg>
  );
}

const SUR_MS = 2600;

export interface PropsOutils {
  couleur: number;
  taille: number;
  vide: boolean;
  surCouleur: (couleur: number) => void;
  surTaille: (taille: number) => void;
  surAnnuler: () => void;
  surEffacer: () => void;
}

export function TelephoneOutils({ couleur, taille, vide, surCouleur, surTaille, surAnnuler, surEffacer }: PropsOutils) {
  /** Tout effacer se confirme : un pouce qui dérape ne perd pas le dessin. */
  const [sur, setSur] = useState(false);
  useEffect(() => {
    if (!sur) return;
    const id = window.setTimeout(() => setSur(false), SUR_MS);
    return () => window.clearTimeout(id);
  }, [sur]);
  const crayon = (i: number) => {
    const c = CRAYONS[i]!;
    return <TelephoneOutil key={c.jeton} genre="crayon" etiquette={c.nom} choisi={couleur === i} surAppui={() => surCouleur(i)}><Mine jeton={c.jeton} /></TelephoneOutil>;
  };
  const effacer = () => {
    if (sur) surEffacer();
    setSur(!sur);
  };
  return (
    <div className="tpt-outils" role="group" aria-label="Outils de dessin">
      {[0, 1, 2, 3].map(crayon)}
      <TelephoneOutil etiquette="Gomme" choisi={couleur === TRAIT_GOMME} surAppui={() => surCouleur(TRAIT_GOMME)}>
        <Croquis><path d="m10 29 15-17 13 11-12 14H17Z" /><path d="m18 20 13 11M14 37h22" /></Croquis>
      </TelephoneOutil>
      {/* Écran court : une seule case, qui passe d’une épaisseur à la suivante. */}
      <TelephoneOutil genre="tour" etiquette={`Trait ${NOMS_TAILLES[taille]}. Changer d’épaisseur`} surAppui={() => surTaille((taille + 1) % EPAISSEURS.length)}>
        <Croquis><Vague taille={taille} /></Croquis>
      </TelephoneOutil>
      {[4, 5, 6, 7].map(crayon)}
      <TelephoneOutil etiquette="Annuler le dernier trait" inactif={vide} surAppui={surAnnuler}>
        <Croquis><path d="M13 20h15a8.5 8.5 0 0 1 0 17H18" /><path d="m20 12-8 8 8 8" /></Croquis>
      </TelephoneOutil>
      {EPAISSEURS.map((_, i) => (
        <TelephoneOutil key={i} genre="taille" etiquette={`Trait ${NOMS_TAILLES[i]}`} choisi={taille === i} surAppui={() => surTaille(i)}>
          <Croquis><Vague taille={i} /></Croquis>
        </TelephoneOutil>
      ))}
      <TelephoneOutil genre="effacer" etiquette={sur ? "Confirmer\u00a0: tout effacer" : "Tout effacer"} inactif={vide} surAppui={effacer}>
        {sur ? <b>Sûr{"\u00a0"}?</b> : <><Croquis><path d="M13 9h15l8 8v22H13Z" /><path d="M28 9v8h8M19 25l11 8M30 25l-11 8" /></Croquis><span>Tout effacer</span></>}
      </TelephoneOutil>
    </div>
  );
}
