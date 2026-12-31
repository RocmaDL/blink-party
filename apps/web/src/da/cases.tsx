// Les cases du plateau dessinées à plat (DESIGN.md §7) : forme, couleur et symbole nuit, dans un repère où une case
// ordinaire a 11 de rayon. Une seule source pour la carte du téléphone et les icônes de case. Les modèles en volume de
// la télé (`outils/blender/modeles/case_*.py`) ont les mêmes formes.

import type { ReactNode } from "react";
import type { TypeCase } from "@blink/shared";

const DISQUE = "M-11 0a11 11 0 1 0 22 0a11 11 0 1 0-22 0Z";

export const FORMES_CASE: Record<TypeCase, { d: string; fond: string }> = {
  bleue: { d: DISQUE, fond: "var(--c-case-bleue)" },
  petite: { d: "M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0Z", fond: "var(--c-anneau-bleue)" },
  rouge: { d: DISQUE, fond: "var(--c-case-rouge)" },
  blink: { d: DISQUE, fond: "var(--c-blink)" },
  boutique: { d: "M-7-11H7q4 0 4 4V7q0 4-4 4H-7q-4 0-4-4V-7q0-4 4-4Z", fond: "var(--c-boutique)" },
  chaos: { d: "M0-13A13 13 0 0 1 0 13L-1.3 11.5L-3.7 11L-7 12.1L-6.9 9.3L-8.7 7.7L-12.1 7L-10.6 4.6L-11.4 2.3L-14 0L-11.5 -1.3L-11 -3.7L-12.1 -7L-9.3 -6.9L-7.7 -8.7L-7 -12.1L-4.6 -10.6L-2.3 -11.4Z", fond: "var(--c-chaos)" },
  cadeau: { d: "M0-13 11.3-6.5V6.5L0 13-11.3 6.5V-6.5Z", fond: "var(--c-brume)" },
  vol_blink: { d: "M0-14 14 0 0 14-14 0Z", fond: "var(--j-lilas)" },
  depart: { d: "M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0Z", fond: "var(--c-releve)" },
  serre: { d: "M-11 9V-1.5a11 11 0 0 1 22 0V9q0 2.5-2.5 2.5h-17Q-11 11.5-11 9Z", fond: "var(--c-serre)" },
  lunette: { d: "M-5-12H5L12-5V5L5 12H-5L-12 5V-5Z", fond: "var(--c-lunette)" },
  cueillette: { d: "M0-8.6C2.6-12.4 12.6-12 12.6-2 12.6 6 6.6 12.4 2.6 12.4 1.2 12.4 1 11.6 0 11.6S-1.2 12.4-2.6 12.4C-6.6 12.4-12.6 6-12.6-2-12.6-12-2.6-12.4 0-8.6Z", fond: "var(--c-cueillette)" },
  citerne: { d: "M0-15.5C4.6-9 11.5-3.6 11.5 3A11.5 10.5 0 0 1-11.5 3C-11.5-3.6-4.6-9 0-15.5Z", fond: "var(--c-citerne)" },
};

const TRAIT = { fill: "none", stroke: "var(--c-nuit)", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const PLEIN = { fill: "var(--c-nuit)" } as const;

const SYMBOLES: Partial<Record<TypeCase, ReactNode>> = {
  bleue: <path d="M0-5V5M-5 0H5" {...TRAIT} />,
  petite: <path d="M0-3.6V3.6M-3.6 0H3.6" {...TRAIT} strokeWidth={2.4} />,
  rouge: <path d="M-5 0H5" {...TRAIT} />,
  boutique: <path d="M-6-4H6M-4-4V5H4V-4" {...TRAIT} />,
  // Pile ou face : à gauche (dents) la moitié de la tête de mort, à droite (rond, vert) le trèfle à quatre feuilles.
  chaos: (
    <>
      <path d="M0-13A13 13 0 0 1 0 13Z" fill="var(--c-chaos-chance)" />
      <path d="M0-10.6A10.6 10.6 0 0 1 0 10.6Z" fill="var(--c-chaos-chance-fond)" />
      <path d="M0-9.8A9.8 9.8 0 0 0 0 9.8Z" fill="var(--c-chaos-fond)" />
      <g transform="scale(1.25)">
        <path d="M0-6.8C-4.2-6.8-6.6-4.2-6.6-.9-6.6 1.3-5.7 2.6-4.2 3.4V5.9Q-4.2 7-3.1 7H0Z" fill="var(--c-lampe)" />
        <circle cx="-3" cy="-.6" r="2" fill="var(--c-chaos-fond)" />
        <path d="M0 1.6-1.4 3.6H0ZM-2 5H-.8V7H-2Z" fill="var(--c-chaos-fond)" />
      </g>
      <path d="M5.2-.6q0 4.4 2.6 7.4" fill="none" stroke="var(--c-chaos-chance)" strokeWidth={1.4} strokeLinecap="round" />
      <g transform="translate(5.2-.6)" fill="var(--c-chaos-chance)" stroke="var(--c-chaos-chance-fond)" strokeWidth={0.5}>
        {[45, 135, 225, 315].map((angle) => (
          <path key={angle} d="M0 0C1.2 1.7 3 3.1 4.4 2.3 5.5 1.6 5.1 .4 3.9 0 5.1-.4 5.5-1.6 4.4-2.3 3-3.1 1.2-1.7 0 0Z" transform={`rotate(${angle})`} />
        ))}
      </g>
    </>
  ),
  cadeau: <path d="M0-6V7M-6-1H6" {...TRAIT} />,
  vol_blink: (
    <>
      <path d="M0-2.4C2.6-3.8 8.4-4 8.4-.6 8.4 2.4 5.8 4.2 3.8 4.2 1.8 4.2 1.2 2.4 0 2.4S-1.8 4.2-3.8 4.2C-5.8 4.2-8.4 2.4-8.4-.6-8.4-4-2.6-3.8 0-2.4Z" {...PLEIN} />
      <circle cx="-3.9" cy=".2" r="1.7" fill="var(--c-lampe)" />
      <circle cx="3.9" cy=".2" r="1.7" fill="var(--c-lampe)" />
    </>
  ),
  serre: (
    <>
      <path d="M0 7.6V-.6" {...TRAIT} strokeWidth={2.4} />
      <path d="M0 2C-5.6 2.4-7.6-1.2-7.2-4.4-3-4.6-.2-2.4 0 2ZM0-1C-.2-5.4 2.8-8 7-7.6 7.2-3.4 4.8-.8 0-1Z" {...PLEIN} />
    </>
  ),
  lunette: (
    <>
      <path d="M-.8 1.6-3.6 8.4M-.8 1.6 2 8.4" {...TRAIT} strokeWidth={2.2} />
      <path d="M-8 1.4-6.4 5 7.6-1 4.8-7.4Z" {...PLEIN} stroke="var(--c-nuit)" strokeWidth={1.4} strokeLinejoin="round" />
    </>
  ),
  cueillette: (
    <>
      <path d="M0-1.6C1.6-4 7-3.6 7 1.4 7 5.4 4 8.4 1.8 8.4 1 8.4.8 8 0 8S-1 8.4-1.8 8.4C-4 8.4-7 5.4-7 1.4-7-3.6-1.6-4 0-1.6Z" {...PLEIN} />
      <path d="M0-3C0-6.4 2.4-8 5.6-7.6 5.6-4.6 3.4-2.8 0-3Z" fill="var(--c-feuille)" stroke="var(--c-nuit)" strokeWidth={1} strokeLinejoin="round" />
    </>
  ),
  citerne: (
    <>
      <circle cy="-3" r="4" fill="var(--c-argent)" stroke="var(--c-nuit)" strokeWidth={2} />
      <path d="M-7 4.6q1.75-2.2 3.5 0t3.5 0 3.5 0 3.5 0M-4.6 8.6q1.5-1.8 3.1 0t3 0 3.1 0" {...TRAIT} strokeWidth={1.9} />
    </>
  ),
};

/** Le symbole d’une case, à poser sur sa forme. Rien pour la place de départ. */
export function SymboleCase({ type }: { type: TypeCase }) {
  return SYMBOLES[type] ?? null;
}

/** Une Pousse, plantée au bord d’une case, à la couleur de son propriétaire : semis (1), pousse (2), citrouille (3). Son pied est à l’origine. */
export function Pousse({ couleur, stade = 2 }: { couleur: string; stade?: 1 | 2 | 3 }) {
  const bord = { stroke: "var(--c-nuit)", strokeLinejoin: "round", strokeLinecap: "round" } as const;
  if (stade === 1) {
    return (
      <>
        <path d="M-.3-4.6C-6.2-2.8-10.4-5.6-11.2-10.4-5.8-12-1.2-9.6-.3-4.6ZM.3-4.6C1.2-9.6 5.8-12 11.2-10.4 10.4-5.6 6.2-2.8 .3-4.6Z" fill={couleur} strokeWidth={2.4} {...bord} />
        <path d="M0 0V-4.4" fill="none" strokeWidth={6.4} {...bord} />
        <path d="M0 0V-5" fill="none" strokeWidth={2.6} strokeLinecap="round" stroke={couleur} />
      </>
    );
  }
  if (stade === 3) {
    return (
      <>
        <path d="M-1.4-18C-1.8-20.6-.6-22.8 2.4-23.8L4.2-21.6C2.4-20.8 2-19.6 2.2-18Z" fill="var(--c-feuille)" strokeWidth={2.2} {...bord} />
        <path d="M0-18.6C2.6-19.8 5.6-19.4 7.6-17.8 10.6-17 12.2-14.2 11.8-11.2 11.6-7.4 9-4.2 5.2-4 3.6-3.2-3.6-3.2-5.2-4-9-4.2-11.6-7.4-11.8-11.2-12.2-14.2-10.6-17-7.6-17.8-5.6-19.4-2.6-19.8 0-18.6Z" fill={couleur} strokeWidth={2.4} {...bord} />
        <path d="M-4.4-16.2C-6.4-13-6.4-8.6-4.4-6M4.4-16.2C6.4-13 6.4-8.6 4.4-6M0-16V-5.8" fill="none" strokeWidth={1.6} {...bord} />
      </>
    );
  }
  return (
    <>
      <path d="M-.6-8.4C-10-7-14-12-13.4-18-6-18.6-1-15-.6-8.4ZM.6-9.4C.4-17 5-22.4 13-21.6 13.4-14 8.6-9.2 .6-9.4Z" fill={couleur} strokeWidth={2.4} {...bord} />
      <path d="M0 0C-.4-3-.4-6 0-9.4" fill="none" strokeWidth={7} {...bord} />
      <path d="M0 0C-.4-3-.4-6 0-10.4" fill="none" strokeWidth={3} strokeLinecap="round" stroke={couleur} />
    </>
  );
}
