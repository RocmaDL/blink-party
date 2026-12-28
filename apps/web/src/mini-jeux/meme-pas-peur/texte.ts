// Taille du texte d’un mème : la plus grande qui tient dans sa zone. Calculée, pas mesurée : la même à la télé, dans
// l’aperçu du téléphone et sans navigateur, et aucun texte ne « saute » après l’affichage.
import type { ZoneMeme } from "@blink/shared";

/** Interligne du texte des mèmes (le même que dans meme.css). */
export const INTERLIGNE = 1.08;
/** Plus gros, un mot seul écraserait l’image. */
const TAILLE_MAX = 10.5;
const TAILLE_MIN = 2.5;
const PAS = 0.25;

/** Largeur d’un caractère en em : Atkinson Hyperlegible Next, graisse 800, relevée dans le fichier de police. */
const LARGEURS: [string, number][] = [
  [" \u00a0.,:;!’'ijI|", 0.32],
  ["()l-frt\"", 0.41],
  ["1/–cçsz", 0.52],
  ["CRVKYU«»ADHXGN&O", 0.72],
  ["wQ…—", 0.8],
  ["MmWœŒ%", 0.95],
];
const largeurDe = new Map(LARGEURS.flatMap(([lettres, em]) => [...lettres].map((l) => [l, em] as const)));

/** Un dessin (emoji) ou une lettre hors de la police prend la place d’un carré et quart. */
export function largeurTexte(texte: string): number {
  let em = 0;
  for (const c of texte.normalize("NFC")) em += largeurDe.get(c) ?? ((c.codePointAt(0) as number) > 0x2fff ? 1.25 : 0.61);
  return em;
}

/** Nombre de lignes de ce texte dans `largeur` em, avec les coupures d’un navigateur (`overflow-wrap: anywhere`). */
export function lignes(texte: string, largeur: number): number {
  let n = 1;
  let x = 0;
  for (const mot of texte.split(" ")) {
    const l = largeurTexte(mot);
    const espace = x > 0 ? 0.32 : 0;
    if (x + espace + l <= largeur) x += espace + l;
    else {
      if (x > 0) n++;
      const morceaux = Math.max(1, Math.ceil(l / largeur));
      n += morceaux - 1;
      x = l - (morceaux - 1) * largeur;
    }
  }
  return n;
}

/**
 * Taille du texte, en % de la largeur du mème (unité `cqi`). `rapport` : largeur / hauteur du modèle. Un mot n’est coupé
 * que s’il ne tient pas à la plus petite taille.
 */
export function tailleTexte(texte: string, zone: Pick<ZoneMeme, "l" | "h">, rapport: number): number {
  // Le contour déborde un peu des lettres, et la police de secours est plus large : une petite marge.
  const largeur = zone.l * 0.95;
  const hauteur = zone.h / rapport;
  const plusLong = Math.max(0, ...texte.split(" ").map(largeurTexte));
  for (let t = TAILLE_MAX; t > TAILLE_MIN; t -= PAS) {
    if (plusLong * t <= largeur && lignes(texte, largeur / t) * INTERLIGNE * t <= hauteur) return t;
  }
  return TAILLE_MIN;
}
