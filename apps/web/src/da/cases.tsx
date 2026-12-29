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
  chaos: { d: "M0 -14L1.5 -11.7L4.1 -11.1L7.6 -11.8L7.6 -9.1L9.5 -7.1L12.7 -5.8L11.3 -3.5L11.8 -0.9L13.9 2L11.4 3.1L10.4 5.6L10.6 9.2L7.9 8.8L5.7 10.4L3.9 13.4L1.9 11.7L-0.8 11.8L-3.9 13.4L-4.7 10.8L-7.1 9.5L-10.6 9.2L-9.8 6.6L-11.1 4.2L-13.9 2L-11.8 0.2L-11.6 -2.5L-12.7 -5.8L-10.1 -6.2L-8.4 -8.3L-7.6 -11.8L-5.1 -10.7L-2.5 -11.6Z", fond: "var(--c-chaos)" },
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
  chaos: (
    <>
      <circle r="9.8" fill="var(--c-chaos-fond)" />
      <path d="M0-6.8C4.2-6.8 6.6-4.2 6.6-.9 6.6 1.3 5.7 2.6 4.2 3.4V5.9Q4.2 7 3.1 7H-3.1Q-4.2 7-4.2 5.9V3.4C-5.7 2.6-6.6 1.3-6.6-.9-6.6-4.2-4.2-6.8 0-6.8Z" fill="var(--c-lampe)" />
      <circle cx="-2.7" cy="-.5" r="1.9" fill="var(--c-chaos-fond)" />
      <circle cx="2.7" cy="-.5" r="1.9" fill="var(--c-chaos-fond)" />
      <path d="M0 1.6 1.1 3.5H-1.1ZM-1.9 5H-1V7H-1.9ZM1 5H1.9V7H1Z" fill="var(--c-chaos-fond)" />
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

/** Une Pousse, plantée au bord d’une case, à la couleur de son propriétaire. Son pied est à l’origine. */
export function Pousse({ couleur }: { couleur: string }) {
  const bord = { stroke: "var(--c-nuit)", strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <>
      <path d="M-.6-8.4C-10-7-14-12-13.4-18-6-18.6-1-15-.6-8.4ZM.6-9.4C.4-17 5-22.4 13-21.6 13.4-14 8.6-9.2 .6-9.4Z" fill={couleur} strokeWidth={2.4} {...bord} />
      <path d="M0 0C-.4-3-.4-6 0-9.4" fill="none" strokeWidth={7} {...bord} />
      <path d="M0 0C-.4-3-.4-6 0-10.4" fill="none" strokeWidth={3} strokeLinecap="round" stroke={couleur} />
    </>
  );
}
