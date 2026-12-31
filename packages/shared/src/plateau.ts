import type { TypeCase } from "./constantes.js";
import type { IdNouveaute } from "./evolution.js";
import type { IdEvenement, QuartierPlateau } from "./protocole.js";

/**
 * Ce qu’un plateau peut avoir en propre. Une mécanique absente de `Plateau.mecaniques` ne se voit nulle part : ni télé, ni
 * téléphone, ni voix, ni bot, ni objet.
 */
export const MECANIQUES = ["pousses", "tournesol", "citerne", "cueillette", "lunette", "navettes"] as const;
export type IdMecanique = (typeof MECANIQUES)[number];

/** Une case du plateau. x et y sont normalisés entre 0 et 1 (vue de dessus). */
export interface CasePlateau {
  id: string;
  type: TypeCase;
  x: number;
  y: number;
  emplacementBlink: boolean;
  z?: number;
  quartier?: QuartierPlateau;
  /** Ajout : rotation de la case en degrés autour de la verticale, pour qu’elle suive le chemin (plateaux courbes). */
  angle?: number;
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
  /** Ajout : mécaniques de ce plateau (`aMecanique`). */
  mecaniques: readonly IdMecanique[];
  /**
   * Ajout : place de chaque nouveauté dans la partie, de 0 (premier tour) à 1 (dernier tour). Une nouveauté absente n’arrive
   * jamais ; si le plateau a pourtant de quoi la jouer (les navettes de Port-Brume), elle est là dès le premier tour.
   */
  ouverture: Partial<Record<IdNouveaute, number>>;
  /** Ajout : nouveauté qui ouvre ce type de case. Absent : la case est ouverte dès le premier tour. */
  ouvreCases: Partial<Record<TypeCase, IdNouveaute>>;
  /** Ajout : événements qui vont à ce plateau (`aEvenement`). Absent : tous. */
  evenements?: readonly IdEvenement[];
  /** Ajout : case du premier Blink de la partie. Vide, ou hors de `emplacementsBlink` : tirée au hasard parmi eux. */
  premierBlink: string;
  /**
   * Ajout : nom de chaque sortie d’un embranchement, « P02>B1a » → « Vers la Serre » (24 signes au plus), fourches à
   * reculons du Demi-tour comprises. Une seule source pour la flèche de la télé et le bouton du téléphone.
   */
  nomsRoutes?: Record<string, string>;
}

/** Ajout : ce plateau a-t-il cette mécanique ? */
export function aMecanique(plateau: Plateau, id: IdMecanique): boolean {
  return plateau.mecaniques.includes(id);
}

/** Ajout : cet événement peut-il arriver sur ce plateau ? Une citrouille géante n’a rien à faire sur un quai. */
export function aEvenement(plateau: Plateau, id: IdEvenement): boolean {
  return plateau.evenements === undefined || plateau.evenements.includes(id);
}

/** Ajout : les Pousses grandissent-elles ici ? Pas à Grand Saturne (78 cases), gardé tel quel : péage fixe. */
export function poussesGrandissent(plateau: Plateau): boolean {
  return aMecanique(plateau, "pousses") && plateau.id !== "potager-saturne";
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
export const LIBELLE_QUARTIER: Record<QuartierPlateau, string> = {
  potager: "le Potager",
  observatoire: "l’Observatoire",
  port: "le Port",
  verger: "le Verger",
  clairiere: "la Clairière",
  grue: "le quai de la Grue",
  lanternes: "le quai des Lanternes",
  caisses: "le quai aux Caisses",
  jetee: "la Jetée",
};
