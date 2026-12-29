// Le plateau vu de haut : où sont ses cases sur le dessin, laquelle un doigt vient de toucher, dans quel sens on marche.
// Fonctions pures (essais : plan-plateau.test.ts), sans React ni navigateur.

import type { Plateau } from "@blink/shared";
import type { PointCarte } from "./gestes-carte.ts";

/** Unités du dessin par unité du plateau. Une case ordinaire a 11 de rayon, sa voisine est à 39 au moins : 17 de vide entre deux cases, environ 16 px au zoom de départ de la carte. */
export const ECHELLE_PLAN = 13;

/** Rayon de toucher d’une case, en pixels de l’écran : 44 px de large, quel que soit le zoom. */
const RAYON_TOUCHER_PX = 22;
/** À cette distance du centre (en unités du dessin), le doigt est sur la case, même si un pion la recouvre en partie. */
const SUR_LA_CASE = 12;

export interface CadrePlan {
  x: number;
  y: number;
  l: number;
  h: number;
}

export type Points = ReadonlyMap<string, PointCarte>;

export const pointsDuPlan = (cases: Plateau["cases"]): Map<string, PointCarte> => new Map(cases.map((c) => [c.id, { x: c.x * ECHELLE_PLAN, y: c.y * ECHELLE_PLAN }]));

/** Le cadre qui contient tout le plateau, avec la place des pions, qui se dressent au-dessus de leur case. */
export function cadreDuPlan(points: Points, marge = 40, haut = 62): CadrePlan {
  const xs = [...points.values()].map((p) => p.x);
  const ys = [...points.values()].map((p) => p.y);
  const x = Math.min(...xs) - marge;
  const y = Math.min(...ys) - haut;
  return { x, y, l: Math.max(...xs) + marge - x, h: Math.max(...ys) + marge - y };
}

/**
 * La case touchée, ou null si le doigt est tombé loin de tout. `pions` : les disques des pions, avec la case où chacun se
 * tient ; toucher la tête d’un pion montre sa case, sauf si le doigt est pile sur une autre. `k` : pixels par unité.
 */
export function caseTouchee(p: PointCarte, points: Points, pions: readonly (PointCarte & { r: number; caseId: string })[], k: number): string | null {
  let proche: string | null = null;
  let d = Infinity;
  for (const [id, c] of points) {
    const e = Math.hypot(c.x - p.x, c.y - p.y);
    if (e < d) [proche, d] = [id, e];
  }
  if (d <= SUR_LA_CASE) return proche;
  const pion = [...pions].reverse().find((j) => Math.hypot(j.x - p.x, j.y - p.y) <= j.r);
  if (pion) return pion.caseId;
  return d <= Math.max(RAYON_TOUCHER_PX / k, SUR_LA_CASE) ? proche : null;
}

/** Un chevron au milieu de chaque lien : le sens de la marche. Un seul tracé pour tout le plateau. */
export function chevrons(liens: Plateau["liens"], points: Points, taille = 4.4): string {
  return liens
    .map((l) => {
      const [a, b] = [points.get(l.de), points.get(l.vers)];
      const n = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
      if (!a || !b || n === 0) return "";
      const [ux, uy] = [(b.x - a.x) / n, (b.y - a.y) / n];
      const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      const pt = (avant: number, cote: number) => `${(mx + ux * avant - uy * cote).toFixed(1)} ${(my + uy * avant + ux * cote).toFixed(1)}`;
      return `M${pt(-taille * 0.5, -taille)}L${pt(taille * 0.6, 0)}L${pt(-taille * 0.5, taille)}`;
    })
    .join("");
}

export interface ArcNavette {
  /** Points de la courbe, du bord de la case de départ au bord de la case d’arrivée. */
  points: PointCarte[];
  /** Les chevrons le long de la courbe : le sens du vol. */
  sens: string;
  /** La pointe, contre la case d’arrivée. */
  pointe: string;
  /** Le haut de la courbe : de quoi y écrire. */
  milieu: PointCarte;
}

/** Le vol d’une navette : une courbe, pour qu’on ne la prenne pas pour un chemin de cases. `bord` : distance laissée libre aux deux bouts. */
export function arcNavette(a: PointCarte, b: PointCarte, bord = 15): ArcNavette {
  const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const creux = Math.min(46, n * 0.16);
  const c = { x: (a.x + b.x) / 2 + ((b.y - a.y) / n) * creux * 2, y: (a.y + b.y) / 2 - ((b.x - a.x) / n) * creux * 2 };
  const en = (t: number): PointCarte => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y });
  const vers = (t: number): PointCarte => {
    const d = { x: 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x), y: 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y) };
    const l = Math.hypot(d.x, d.y) || 1;
    return { x: d.x / l, y: d.y / l };
  };
  const f = (v: number) => Math.round(v * 10) / 10;
  const marge = Math.min(0.4, bord / n);
  const points = Array.from({ length: 25 }, (_, i) => en(marge + ((1 - 2 * marge) * i) / 24)).map((p) => ({ x: f(p.x), y: f(p.y) }));
  // Un angle ouvert vers l’arrière, planté en `t` ; `q` : sa demi-taille.
  const angle = (t: number, q: number, fermer: boolean) => {
    const [p, u] = [en(t), vers(t)];
    return `M${f(p.x - u.x * q - u.y * q)} ${f(p.y - u.y * q + u.x * q)}L${f(p.x + u.x * q)} ${f(p.y + u.y * q)}L${f(p.x - u.x * q + u.y * q)} ${f(p.y - u.y * q - u.x * q)}${fermer ? "Z" : ""}`;
  };
  const pas = Math.max(2, Math.round(n / 42));
  const sens = Array.from({ length: pas - 1 }, (_, i) => angle((i + 1) / pas, 3.4, false)).join("");
  return { points, sens, pointe: angle(1 - marge, 9, true), milieu: en(0.5) };
}
