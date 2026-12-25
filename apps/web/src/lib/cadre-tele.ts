// Place le canevas de la télé (1920 × 1080) dans la fenêtre.
//
// Une fenêtre presque au bon format (1366 × 768, par exemple) laissait un liseré d’un pixel sur les côtés, et le canevas
// commençait à une fraction de pixel : une vidéo dépassait alors de ses cadres en haut et à gauche.

export interface CadreTele {
  echelle: number;
  /** Coin haut gauche du canevas, en pixels entiers. */
  x: number;
  y: number;
}

/** En dessous de cet écart, on remplit la fenêtre au lieu de laisser un liseré : on perd au plus trois pixels d’un bord. */
const LISERE_MAX = 3;

export function cadrerTele(largeur: number, hauteur: number): CadreTele {
  const entier = Math.min(largeur / 1920, hauteur / 1080);
  const plein = Math.max(largeur / 1920, hauteur / 1080);
  const vide = Math.max(largeur - 1920 * entier, hauteur - 1080 * entier);
  if (vide <= LISERE_MAX) return { echelle: plein, x: 0, y: 0 };
  return { echelle: entier, x: Math.round((largeur - 1920 * entier) / 2), y: Math.round((hauteur - 1080 * entier) / 2) };
}
