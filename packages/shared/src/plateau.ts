import type { TypeCase } from "./constantes.js";

/** Une case du plateau. x et y sont normalisés entre 0 et 1 (vue de dessus). */
export interface CasePlateau {
  id: string;
  type: TypeCase;
  x: number;
  y: number;
  emplacementBlink: boolean;
  z?: number;
  quartier?: "potager" | "observatoire" | "port" | "verger";
}

/**
 * Lien orienté entre deux cases.
 * navette : lien d’entrée d’une navette, utilisable en avant seulement si cette navette est ouverte.
 * navetteRetour : lien de sortie, utilisable à reculons (Demi-tour) seulement si la navette est ouverte.
 */
export interface LienPlateau {
  de: string;
  vers: string;
  navette?: number;
  navetteRetour?: number;
}

export interface Plateau {
  id: string;
  nom: string;
  cases: CasePlateau[];
  liens: LienPlateau[];
  emplacementsBlink: string[];
}

/** Navette ouverte au tour donné (1, 2, 3, 1…), règle du plateau Anneau et navettes. */
export function navetteOuverteAuTour(tour: number): number {
  return ((Math.max(1, tour) - 1) % 3) + 1;
}

/** Ajout : nom français d’un quartier, avec l’article, pour les textes visibles (« vers le Port »). */
export const LIBELLE_QUARTIER: Record<NonNullable<CasePlateau["quartier"]>, string> = {
  potager: "le Potager",
  observatoire: "l’Observatoire",
  port: "le Port",
  verger: "le Verger",
};
