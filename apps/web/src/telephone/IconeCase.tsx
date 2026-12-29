import type { TypeCase } from "@blink/shared";
import { FORMES_CASE, SymboleCase } from "../da/cases";
import { NOM_LIEU } from "./tour";

type TypeDessin = TypeCase | "blink";

export const NOM_CASE: Record<TypeDessin, string> = {
  ...NOM_LIEU,
  bleue: "case bleue",
  petite: "petite case",
  rouge: "case rouge",
  blink: "le Blink",
  chaos: "case Chaos",
  cadeau: "case Cadeau",
  depart: "le départ",
};

const FICHIER: Partial<Record<TypeDessin, string>> = { bleue: "case-bleue", rouge: "case-rouge", blink: "case-blink", boutique: "case-boutique", chaos: "case-chaos", depart: "case-generique" };

/** Le dessin d’une case, avec sa forme, sa couleur et son symbole (DESIGN.md §7). Décoratif : le nom se dit à côté. */
export function IconeCase({ type, taille }: { type: TypeDessin; taille: number }) {
  const fichier = FICHIER[type];
  // eslint-disable-next-line @next/next/no-img-element
  if (fichier) return <img src={`/da/${fichier}.svg`} width={taille} height={taille} alt="" />;
  if (type !== "cadeau" && type !== "blink") {
    return (
      <svg viewBox="-16 -17 32 32" width={taille} height={taille} aria-hidden="true">
        <path d={FORMES_CASE[type].d} fill={FORMES_CASE[type].fond} stroke="var(--c-nuit)" strokeWidth={1.8} strokeLinejoin="round" />
        <SymboleCase type={type} />
      </svg>
    );
  }
  const trait = { stroke: "var(--c-nuit)", strokeWidth: 6, strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 120 120" width={taille} height={taille} aria-hidden="true">
      <path d="M100.7 83.5 60 107 19.3 83.5v-47L60 13l40.7 23.5Z" fill="var(--c-brume)" {...trait} />
      <path d="M40 50h40v34H40Z" fill="var(--c-lampe)" {...trait} />
      <path d="M60 50v34M36 50h48M60 48q-16-18-18-2M60 48q16-18 18-2" fill="none" {...trait} stroke="var(--c-store)" />
    </svg>
  );
}
