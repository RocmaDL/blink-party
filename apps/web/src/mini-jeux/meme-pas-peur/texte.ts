// Taille du texte d’un mème : la plus grande qui tient dans sa zone. Calculée, pas mesurée : la même à la télé, dans
// l’aperçu du téléphone et sans navigateur, et aucun texte ne « saute » après l’affichage.
import type { ZoneMeme } from "@blink/shared";

/** Interligne du texte des mèmes (le même que dans meme.css). */
export const INTERLIGNE = 1.08;
/** Plus gros, un mot seul écraserait l’image. */
const TAILLE_MAX = 10.5;
/** Soixante lettres larges y tiennent dans toutes les zones. En dessous, un seul mot sans fin (« hahahaha… ») serait illisible : il se coupe. */
const TAILLE_MIN = 4;
const PAS = 0.25;

/** Largeur d’un caractère en em : Winky Sans, graisse 800, relevée dans un navigateur (`measureText`, police du site chargée). Le plus large de chaque groupe. */
const LARGEURS: [string, number][] = [
  [" \u00a0.,:;!’'ijîï|", 0.27],
  ["l", 0.31],
  ["ft()/I\"?", 0.4],
  ["cçrsxz1-CLS", 0.49],
  ["aàâbdeéèêëgkopqvyEÉÈÊFTY«»–", 0.545],
  ["ABDHN4ÀÂ=", 0.64],
  ["wMW…+&#", 0.77],
  ["mœæ%—", 0.835],
  ["Œ@", 0.9],
];
const largeurDe = new Map(LARGEURS.flatMap(([lettres, em]) => [...lettres].map((l) => [l, em] as const)));

/** Un dessin (emoji) ou une lettre hors de la police prend la place d’un carré et quart. */
export function largeurTexte(texte: string): number {
  let em = 0;
  for (const c of texte.normalize("NFC")) em += largeurDe.get(c) ?? ((c.codePointAt(0) as number) > 0x2fff ? 1.25 : 0.59);
  return em;
}

/** Les lignes de ce texte dans `largeur`, mot après mot. Un mot plus long que la place se coupe où il peut. */
function lignes(texte: string, largeur: number, mesurer: (t: string) => number = largeurTexte): string[] {
  const rendu: string[] = [];
  let ligne = "";
  for (const mot of texte.split(" ").filter(Boolean)) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (mesurer(essai) <= largeur) {
      ligne = essai;
      continue;
    }
    if (ligne) rendu.push(ligne);
    ligne = "";
    for (const c of mot) {
      if (ligne && mesurer(ligne + c) > largeur) {
        rendu.push(ligne);
        ligne = "";
      }
      ligne += c;
    }
  }
  return ligne ? [...rendu, ligne] : rendu;
}

type Place = Pick<ZoneMeme, "l" | "h">;
/** Le contour déborde un peu des lettres, et la police de secours est plus large : une petite marge dans la zone. */
const PART_ZONE = 0.95;

/** Ce texte tient-il dans sa zone à cette taille (% de la largeur du mème), sans couper un mot ? */
function tient(texte: string, zone: Place, rapport: number, taille: number): boolean {
  const largeur = zone.l * PART_ZONE;
  const plusLong = Math.max(0, ...texte.split(" ").map(largeurTexte));
  return plusLong * taille <= largeur && lignes(texte, largeur / taille).length * INTERLIGNE * taille <= zone.h / rapport;
}

/**
 * Taille du texte, en % de la largeur du mème (unité `cqi`). `rapport` : largeur / hauteur du modèle. Un mot n’est coupé
 * que s’il ne tient pas à la plus petite taille.
 */
export function tailleTexte(texte: string, zone: Place, rapport: number): number {
  for (let t = TAILLE_MAX; t > TAILLE_MIN; t -= PAS) if (tient(texte, zone, rapport, t)) return t;
  return TAILLE_MIN;
}

/**
 * Tous les textes tiennent-ils dans leur zone à `taille` px, dans une case de `largeur` × `hauteur` px ? Sinon, le mème passe
 * en bandes : mieux vaut sortir des zones que d’écrire trop petit pour le canapé.
 */
export function tiennentA(taille: number, textes: readonly string[], zones: readonly Place[], rapport: number, { largeur, hauteur }: { largeur: number; hauteur: number }): boolean {
  const cote = Math.min(largeur, hauteur * rapport);
  return zones.every((zone, i) => !textes[i] || tient(textes[i] as string, zone, rapport, (100 * taille) / cote));
}

/** Marge de chaque côté des textes d’un mème en bandes, en px (la même que dans meme.css) ; au-dessus et au-dessous, la moitié. */
export const MARGE_BANDES = 16;
/** Au-delà, on ne voit plus que du texte. */
const COUVERT_MAX = 0.6;

/**
 * Un mème en bandes, dans une case de `largeur` × `hauteur` px : sa largeur, celle de l’image ou juste assez de plus pour que ses
 * textes, à `taille` px, ne coupent aucun mot et n’en cachent pas plus de six dixièmes. Et la taille de ses textes : `taille`,
 * sauf deux longues légendes en capitales dans une petite case, un peu plus petites plutôt que par-dessus le mème voisin.
 */
export function bandes(taille: number, textes: readonly string[], rapport: number, { largeur, hauteur }: { largeur: number; hauteur: number }): { largeur: number; taille: number } {
  const image = Math.min(largeur, hauteur * rapport);
  const couvert = (l: number, t: number) => textes.reduce((n, texte) => n + lignes(texte, (l - 2 * MARGE_BANDES) / t).length, 0) * INTERLIGNE * t;
  const mot = Math.max(0, ...textes.flatMap((t) => t.split(" ")).map(largeurTexte)) * taille + 2 * MARGE_BANDES;
  for (let l = Math.max(image, mot); l < largeur; l += 4) if (couvert(l, taille) <= COUVERT_MAX * (image / rapport)) return { largeur: Math.ceil(l), taille };
  let t = taille;
  while (t > taille / 2 && couvert(largeur, t) > hauteur - MARGE_BANDES) t--;
  return { largeur, taille: t };
}

/** La hauteur de ces textes en bandes, marges comprises : une longue légende dépasse son image, et ce qui se pose au-dessus doit la suivre. */
export function hautDesBandes(taille: number, textes: readonly string[], rapport: number, place: { largeur: number; hauteur: number }): number {
  if (textes.every((t) => !t)) return 0;
  const { largeur, taille: t } = bandes(taille, textes, rapport, place);
  return Math.ceil(textes.reduce((n, texte) => n + lignes(texte, (largeur - 2 * MARGE_BANDES) / t).length, 0) * INTERLIGNE * t + MARGE_BANDES);
}

/** Coupe un texte en lignes dans `largeur` (en em, sauf `mesurer`), et les équilibre comme `text-wrap: balance`. */
export function couper(texte: string, largeur: number, mesurer: (t: string) => number = largeurTexte): string[] {
  const larges = lignes(texte, largeur, mesurer);
  const plusLong = Math.max(0, ...texte.split(" ").map(mesurer));
  if (larges.length < 2 || plusLong > largeur) return larges;
  let [bas, haut] = [plusLong, largeur];
  for (let i = 0; i < 12; i++) {
    const milieu = (bas + haut) / 2;
    if (lignes(texte, milieu, mesurer).length > larges.length) bas = milieu;
    else haut = milieu;
  }
  return lignes(texte, haut, mesurer);
}

/**
 * La taille d’un texte dans sa zone, et ses lignes. Calculées, elles aussi : la télé (Chromium 108) ne connaît pas
 * `text-wrap: balance`, et le même texte se couperait autrement sur elle, au téléphone et dans l’image à enregistrer.
 * `minimum` : la plus petite taille permise, dans la même unité.
 */
export function composer(texte: string, zone: Place, rapport: number, minimum = 0): { taille: number; lignes: string[] } {
  const taille = Math.max(minimum, tailleTexte(texte, zone, rapport));
  return { taille, lignes: couper(texte, (zone.l * PART_ZONE) / taille) };
}
