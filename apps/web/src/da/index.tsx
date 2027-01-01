import type { CSSProperties } from "react";
import type { Astre, Couleur, IdObjet } from "@blink/shared";
import { BLINK_SVG, PIONS_SVG } from "./svg.generated";

/** Où regarde un pion, et son humeur : pupilles et paupières bougent, son dessin ne change pas (mouvement.css). `dort` : absent.
    `clin` : bravo. `surpris` : il vient de se passer quelque chose. `concentre` : il joue. `decu` : perdu. `malin` : il prépare un coup. */
export type Regard = "haut" | "bas" | "gauche" | "droite" | "haut-gauche" | "haut-droite" | "dort" | "clin" | "surpris" | "concentre" | "decu" | "malin";

/** Pion : l’astre à la couleur du joueur (le SVG de la DA colore tout par currentColor). */
export function Pion({
  astre,
  couleur,
  taille = 88,
  vivant = true,
  delai = 0,
  estompe = false,
  regard,
  className = "",
}: {
  astre: Astre;
  couleur: Couleur;
  taille?: number;
  vivant?: boolean;
  /** Décalage du clignement, 0 à 1, pour que les pions ne clignent pas ensemble. */
  delai?: number;
  estompe?: boolean;
  /** Absent : il regarde droit devant lui. */
  regard?: Regard;
  className?: string;
}) {
  const style = {
    width: taille,
    height: taille,
    color: `var(--j-${couleur})`,
    opacity: estompe ? 0.4 : 1,
    "--d": `${(delai * 6.3).toFixed(2)}s`,
    "--du": `${(5.2 + delai * 3.8).toFixed(2)}s`,
  } as CSSProperties;
  return (
    <span
      className={`pion-boite ${vivant ? "pions-vivants" : ""} ${regard ? `regard--${regard}` : ""} ${className}`}
      style={style}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: PIONS_SVG[astre] ?? "" }}
    />
  );
}

/** Le Blink : un œil jaune. `clin` change de valeur à chaque événement pour rejouer le clin d’œil (470 ms). */
export function Blink({ largeur = 120, clin = 0, demo = false, className = "" }: { largeur?: number; clin?: number; demo?: boolean; className?: string }) {
  return (
    <svg
      key={clin}
      viewBox="0 0 120 84"
      width={largeur}
      height={(largeur * 84) / 120}
      overflow="visible"
      className={`${className} ${demo ? "bk--demo" : clin ? "bk--clin" : ""}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: BLINK_SVG }}
    />
  );
}

export function Piece({ taille = 40 }: { taille?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/da/piece.svg" width={taille} height={taille} alt="" className="piece-icone" />;
}

export function Mira({ taille = 160, className = "" }: { taille?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/da/mira.svg" width={taille} height={taille} alt="" className={`mira ${className}`} />;
}

export function Logo({ variante = "empile", largeur }: { variante?: "empile" | "horizontal" | "petit"; largeur: number }) {
  // Variantes « lampe » : lettres à l’encre, pour un fond clair. Les « ciel », claires, restent pour un fond de nuit.
  const fichier = `logo-${variante}-lampe`;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/da/${fichier}.svg`} width={largeur} alt="Blink Party" className="logo" />;
}

export function De({ valeur, taille = 100 }: { valeur: number; taille?: number }) {
  const v = Math.min(6, Math.max(1, Math.round(valeur)));
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/da/de-${v}.svg`} width={taille} height={taille} alt={`Dé : ${valeur}`} />;
}

export function Casquette({ taille = 36 }: { taille?: number }) {
  // Badge du Capitaine : une casquette dessinée à plat (pas d’émoji).
  return (
    <svg viewBox="0 0 48 36" width={taille} height={(taille * 36) / 48} role="img" aria-label="Capitaine" className="casquette">
      <path d="M6 24 Q6 6 24 6 Q42 6 42 24 Z" fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M4 26 Q24 20 44 26 L44 30 Q24 26 4 30 Z" fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="24" cy="15" r="4" fill="var(--c-nuit)" />
    </svg>
  );
}

/** Jusqu’où descend la casquette, en part de la boîte de chaque dessin (mesuré) : elle coiffe la tête, elle ne flotte pas au-dessus. La comète porte la sienne sur la pente. */
const FRONT: Record<Astre, number> = { anneau: 0.31, croissant: 0.18, comete: 0.29, caillou: 0.24, soleil: 0.27, nuage: 0.31, satellite: 0.32, fusee: 0.24, soucoupe: 0.18, ballon: 0.13 };
export const coiffe = (astre: Astre) => ({ "--front": FRONT[astre], ...(astre === "comete" && { "--penche": "24deg" }) }) as CSSProperties;

const TRAIT = { fill: "none", stroke: "currentColor", strokeWidth: 3.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Icône d’objet : formes simples au trait, dessinées pour le jeu (pas d’émoji). */
export function IconeObjet({ id, taille = 56 }: { id: IdObjet; taille?: number }) {
  let formes;
  switch (id) {
    case "de_double":
      formes = (
        <>
          <rect x="6" y="14" width="22" height="22" rx="6" {...TRAIT} />
          <rect x="22" y="10" width="22" height="22" rx="6" {...TRAIT} fill="var(--c-nuit)" />
          <circle cx="29" cy="17" r="1.8" fill="currentColor" />
          <circle cx="37" cy="25" r="1.8" fill="currentColor" />
        </>
      );
      break;
    case "de_choisi":
      formes = (
        <>
          <rect x="8" y="8" width="32" height="32" rx="9" {...TRAIT} />
          <circle cx="24" cy="24" r="3" fill="currentColor" />
          <path d="M24 14v-1M24 35v-1M14 24h-1M35 24h-1" {...TRAIT} />
        </>
      );
      break;
    case "demi_tour":
      formes = <path d="M14 38V20a8 8 0 0 1 8-8h6a8 8 0 0 1 8 8v6M28 20l8 8 8-8" {...TRAIT} transform="translate(-4 2)" />;
      break;
    case "cle_navette":
      formes = (
        <>
          <circle cx="17" cy="24" r="9" {...TRAIT} />
          <path d="M26 24h16M36 24v7M42 24v5" {...TRAIT} />
        </>
      );
      break;
    case "main_baladeuse":
      formes = (
        <>
          <path d="M12 26v-9M19 24V12M26 24V10M33 24V14M12 26c0 10 6 14 13 14s11-5 11-12v-4" {...TRAIT} />
        </>
      );
      break;
    case "ancre":
      formes = (
        <>
          <circle cx="24" cy="10" r="4" {...TRAIT} />
          <path d="M24 14v26M16 22h16M9 30c1 7 7 10 15 10s14-3 15-10" {...TRAIT} />
        </>
      );
      break;
    case "peau_de_banane":
      formes = <path d="M10 14c0 14 10 24 28 24-6-4-6-8-6-12 0-4-6-10-22-12Z" {...TRAIT} />;
      break;
    case "echangeur":
      formes = <path d="M8 18h30M31 11l7 7-7 7M40 32H10M17 25l-7 7 7 7" {...TRAIT} />;
      break;
    case "bouclier":
      formes = <path d="M24 6l14 5v12c0 9-6 15-14 19C16 38 10 32 10 23V11Z" {...TRAIT} />;
      break;
    case "graine":
      formes = <path d="M24 40V22M24 26C14 26 9 20 10 11 19 11 24 17 24 26ZM24 22C24 13 30 8 39 9 39 17 34 22 24 22ZM12 40H36" {...TRAIT} />;
      break;
  }
  return (
    <svg viewBox="0 0 48 48" width={taille} height={taille} aria-hidden="true" className="icone-objet">
      {formes}
    </svg>
  );
}
