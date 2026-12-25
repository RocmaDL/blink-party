import type { TypeCase } from "./constantes.js";

/** Une case du plateau. x et y sont normalisés entre 0 et 1 (vue de dessus). */
export interface CasePlateau {
  id: string;
  type: TypeCase;
  x: number;
  y: number;
  emplacementBlink: boolean;
  z?: number;
  quartier?: "potager" | "observatoire" | "port" | "verger" | "clairiere";
}

/**
 * Lien orienté entre deux cases. Une navette directe (vaisseau à quai) est un seul lien : `navette` + `sensUnique`.
 * sensUnique : jamais emprunté à reculons (sortie de la place de départ, vol d’un vaisseau).
 * navette : lien d’entrée d’une navette, utilisable en avant seulement si cette navette est ouverte.
 * aiguillage : sortie de la Clairière, ouverte quand le Grand Tournesol regarde de ce côté ; l’autre se paie.
 * navetteRetour : lien de sortie, utilisable à reculons (Demi-tour) seulement si la navette est ouverte.
 */
export interface LienPlateau {
  de: string;
  vers: string;
  navette?: number;
  navetteRetour?: number;
  sensUnique?: boolean;
  aiguillage?: CoteTournesol;
}

/** Côté regardé par le Grand Tournesol : l’Observatoire (est) ou le Verger (ouest). */
export type CoteTournesol = "est" | "ouest";

/** Côté du Tournesol au début d’un tour : l’Observatoire aux tours impairs, le Verger aux tours pairs. */
export function tournesolAuTour(tour: number): CoteTournesol {
  return Math.max(1, tour) % 2 === 1 ? "est" : "ouest";
}

export interface Plateau {
  id: string;
  nom: string;
  cases: CasePlateau[];
  liens: LienPlateau[];
  emplacementsBlink: string[];
  /**
   * Ajout : nom de chaque sortie d’un embranchement, « P02>B1a » → « Vers la Serre » (24 signes au plus), fourches à
   * reculons du Demi-tour comprises. Une seule source pour la flèche de la télé et le bouton du téléphone.
   */
  nomsRoutes?: Record<string, string>;
}

/** Navette ouverte au tour donné (1, 2, 3, 1…), règle du plateau Anneau et navettes. */
export function navetteOuverteAuTour(tour: number): number {
  return ((Math.max(1, tour) - 1) % 3) + 1;
}

/**
 * Ajout : navettes ouvertes au tour donné, dans l’ordre (la première est `navetteOuverteAuTour`). Avec deux navettes
 * par tour : 1 et 2, puis 2 et 3, puis 3 et 1. Chaque vaisseau reste donc deux tours à quai, puis s’absente un tour.
 */
export function navettesOuvertesAuTour(tour: number, combien: number): number[] {
  const premiere = navetteOuverteAuTour(tour);
  const nombre = Math.min(3, Math.max(0, Math.floor(combien)));
  return Array.from({ length: nombre }, (_, i) => ((premiere - 1 + i) % 3) + 1);
}

/** Ajout : nom français d’un quartier, avec l’article, pour les textes visibles (« vers le Port »). */
export const LIBELLE_QUARTIER: Record<NonNullable<CasePlateau["quartier"]>, string> = {
  potager: "le Potager",
  observatoire: "l’Observatoire",
  port: "le Port",
  verger: "le Verger",
  clairiere: "la Clairière",
};
