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

type Place = Pick<ZoneMeme, "l" | "h">;

/** Ce texte tient-il dans sa zone à cette taille (% de la largeur du mème), sans couper un mot ? */
function tient(texte: string, zone: Place, rapport: number, taille: number): boolean {
  // Le contour déborde un peu des lettres, et la police de secours est plus large : une petite marge.
  const largeur = zone.l * 0.95;
  const plusLong = Math.max(0, ...texte.split(" ").map(largeurTexte));
  return plusLong * taille <= largeur && lignes(texte, largeur / taille) * INTERLIGNE * taille <= zone.h / rapport;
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

/**
 * Coupe un texte en lignes, pour le dessiner là où aucun navigateur ne le fait (canvas). `mesurer` : largeur d’un texte, dans la
 * même unité que `largeur`. Les lignes s’équilibrent, comme `text-wrap: balance` à l’écran.
 */
export function couper(texte: string, largeur: number, mesurer: (t: string) => number): string[] {
  const enLignes = (max: number): string[] => {
    const rendu: string[] = [];
    let ligne = "";
    for (const mot of texte.split(" ").filter(Boolean)) {
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (mesurer(essai) <= max) {
        ligne = essai;
        continue;
      }
      if (ligne) rendu.push(ligne);
      ligne = "";
      // Un mot plus long que la place se coupe où il peut.
      for (const c of mot) {
        if (ligne && mesurer(ligne + c) > max) {
          rendu.push(ligne);
          ligne = "";
        }
        ligne += c;
      }
    }
    return ligne ? [...rendu, ligne] : rendu;
  };
  const lignesLarges = enLignes(largeur);
  const plusLong = Math.max(0, ...texte.split(" ").map(mesurer));
  if (lignesLarges.length < 2 || plusLong > largeur) return lignesLarges;
  let [bas, haut] = [plusLong, largeur];
  for (let i = 0; i < 12; i++) {
    const milieu = (bas + haut) / 2;
    if (enLignes(milieu).length > lignesLarges.length) bas = milieu;
    else haut = milieu;
  }
  return enLignes(haut);
}
