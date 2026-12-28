// Logique pure de « Trait pour trait » côté écrans : l’espacement et le lissage des points, l’usure du crayon, la lecture
// en direct sur la télé, les cases du mot. Aucune règle du jeu : le serveur décide seul.
// Tests : ../trait-pour-trait.test.ts. Aucun import à l’exécution : Node lit ce fichier tel quel.
// Les points sont à plat : x, y, x, y… en unités de la feuille (0 à 511).

export interface TraitLocal {
  id: number;
  couleur: number;
  taille: number;
  points: number[];
}

// ---------- L’espacement des points ----------

/** Dans une courbe, un point tous les… ; en ligne droite, bien moins souvent. */
const PAS_COURBE = 4;
const PAS_DROIT = 16;
/** Écart à la direction du trait à partir duquel on considère qu’il tourne. */
const ECART = 1.2;

/** Faut-il garder ce point ? `facteur` (1 au moins) espace davantage quand le crayon s’use. */
export function aGarder(points: readonly number[], x: number, y: number, facteur = 1): boolean {
  const n = points.length;
  if (n < 2) return true;
  const dx = x - points[n - 2]!;
  const dy = y - points[n - 1]!;
  const distance = Math.hypot(dx, dy);
  if (distance < PAS_COURBE * facteur) return false;
  if (n < 4 || distance >= PAS_DROIT * facteur) return true;
  const ux = points[n - 2]! - points[n - 4]!;
  const uy = points[n - 1]! - points[n - 3]!;
  return Math.abs(ux * dy - uy * dx) / (Math.hypot(ux, uy) || 1) >= ECART * facteur;
}

/** Une vue reste sous 16 Ko : le serveur compte ainsi le poids d’un dessin, trois octets par point et l’emballage du trait. */
const POIDS_MAX = 13_800;
const POIDS_TRAIT = 42;

/** Part du crayon déjà usée, de 0 à 1 : le plus avancé des points, des traits et du poids. Annuler ou effacer en rend. */
export function partUsee(traits: readonly TraitLocal[], pointsMax: number, traitsMax: number): number {
  let points = 0;
  let poids = 0;
  for (const t of traits) {
    points += t.points.length / 2;
    poids += (t.points.length / 2) * 3 + POIDS_TRAIT + String(t.id).length;
  }
  return Math.max(points / pointsMax, traits.length / traitsMax, poids / POIDS_MAX);
}

/** Jusqu’à la moitié du crayon, aucun effet ; ensuite les points s’écartent peu à peu, sans que le dessin s’arrête net. */
export const facteurUsure = (part: number): number => 1 + 3 * Math.max(0, part - 0.5);

export type Usure = "neuf" | "presque" | "use";
export const usure = (part: number): Usure => (part >= 1 ? "use" : part >= 0.85 ? "presque" : "neuf");

export const compterPoints = (traits: readonly { points: readonly number[] }[]): number => traits.reduce((n, t) => n + t.points.length / 2, 0);

/** Le bord de la feuille, sur le chemin de `a` (dedans) à `b` (dehors). */
export function bordDeFeuille(ax: number, ay: number, bx: number, by: number, max: number): [number, number] {
  let t = 1;
  if (bx < 0) t = Math.min(t, ax / (ax - bx));
  if (bx > max) t = Math.min(t, (max - ax) / (bx - ax));
  if (by < 0) t = Math.min(t, ay / (ay - by));
  if (by > max) t = Math.min(t, (max - ay) / (by - ay));
  return [ax + (bx - ax) * t, ay + (by - ay) * t];
}

// ---------- Le lissage ----------

/**
 * Le trait passe par le milieu de chaque segment et s’arrondit sur les points : une courbe de Bézier par point du milieu.
 * Morceau `j`, de 1 au nombre de points moins 2 : départ, point de contrôle, arrivée.
 */
export function morceau(p: readonly number[], j: number): [number, number, number, number, number, number] {
  const [ax, ay, bx, by, cx, cy] = [p[2 * j - 2]!, p[2 * j - 1]!, p[2 * j]!, p[2 * j + 1]!, p[2 * j + 2]!, p[2 * j + 3]!];
  const debut: [number, number] = j === 1 ? [ax, ay] : [(ax + bx) / 2, (ay + by) / 2];
  return [...debut, bx, by, (bx + cx) / 2, (by + cy) / 2];
}

/** Où s’arrête la partie lissée quand `n` points sont là : la pointe repart de cet endroit, tout droit. */
export function finLissee(p: readonly number[], n: number): [number, number] {
  if (n <= 2) return [p[0]!, p[1]!];
  return [(p[2 * n - 4]! + p[2 * n - 2]!) / 2, (p[2 * n - 3]! + p[2 * n - 1]!) / 2];
}

// ---------- La lecture en direct, sur la télé ----------

/** Combien de points déjà montrés restent vrais avec ce nouveau dessin. Moins que montré : il faut redessiner. */
export function pointsCommuns(avant: readonly TraitLocal[], apres: readonly TraitLocal[]): number {
  let n = 0;
  for (let i = 0; i < avant.length; i++) {
    const [a, b] = [avant[i]!, apres[i]];
    if (!b || b.id !== a.id || b.couleur !== a.couleur || b.taille !== a.taille) return n;
    const commun = Math.min(a.points.length, b.points.length);
    let k = 0;
    while (k < commun && a.points[k] === b.points[k]) k++;
    n += Math.floor(k / 2);
    if (k < a.points.length) return n;
  }
  return n;
}

export interface Tete {
  /** Rang du trait en cours. */
  trait: number;
  /** Points entiers montrés dans ce trait. */
  points: number;
  /** Avancée vers le point suivant, de 0 à 1. */
  part: number;
}

/** Où en est la lecture quand `vus` points (avec une part de point) ont été montrés. */
export function teteDeLecture(traits: readonly TraitLocal[], vus: number): Tete {
  let reste = vus;
  for (let i = 0; i < traits.length; i++) {
    const n = traits[i]!.points.length / 2;
    if (reste < n || i === traits.length - 1) {
      const points = Math.min(n, Math.floor(reste));
      return { trait: i, points, part: points < n ? reste - points : 0 };
    }
    reste -= n;
  }
  return { trait: 0, points: 0, part: 0 };
}

/** Durée sur laquelle étaler les points d’une vue : l’écart habituel entre deux vues, jamais plus d’un quart de seconde. */
export function etalement(ecartMs: number, precedentMs: number): number {
  const borne = Math.min(250, Math.max(60, ecartMs));
  return precedentMs * 0.6 + borne * 0.4;
}

// ---------- Le mot et ses cases ----------

export interface Case {
  lettre: string | null;
  separateur?: boolean;
}

/** Les cases d’un mot connu. Tout ce qui n’est pas une lettre se montre dès le début. */
export const casesDuMot = (mot: string): Case[] => [...mot].map((l) => (/\p{L}/u.test(l) ? { lettre: l } : { lettre: l, separateur: true }));

export interface Rangee {
  /** Rang de la première case dans le mot entier. */
  debut: number;
  cases: Case[];
}

/** Coupe un mot long en deux rangées, au séparateur le plus proche du milieu, sinon au milieu. */
export function couperMot(cases: readonly Case[], confort: number, max: number): Rangee[] {
  if (cases.length <= confort) return [{ debut: 0, cases: [...cases] }];
  const milieu = (cases.length - 1) / 2;
  const coupures = cases.flatMap((c, i) => (c.separateur && i > 0 && i < cases.length - 1 ? [i] : []));
  const ici = coupures.sort((a, b) => Math.abs(a - milieu) - Math.abs(b - milieu))[0];
  if (ici !== undefined && Math.max(ici, cases.length - ici - 1) <= max) {
    const espace = cases[ici]!.lettre === " ";
    return [{ debut: 0, cases: cases.slice(0, espace ? ici : ici + 1) }, { debut: ici + 1, cases: cases.slice(ici + 1) }];
  }
  if (cases.length <= max) return [{ debut: 0, cases: [...cases] }];
  const moitie = Math.ceil(cases.length / 2);
  return [{ debut: 0, cases: cases.slice(0, moitie) }, { debut: moitie, cases: cases.slice(moitie) }];
}

export const nombreDeLettres = (cases: readonly Case[]): number => cases.filter((c) => !c.separateur).length;

/** Lettre tapée dans chaque case : la frappe saute les espaces, les traits d’union et les apostrophes. */
export function poserFrappe(cases: readonly Case[], frappe: string): (string | null)[] {
  let i = 0;
  return cases.map((c) => (c.separateur ? null : (frappe[i++] ?? null)));
}

/** Le mot tapé, avec les traits d’union et les espaces que le clavier n’a pas. */
export const avecSignes = (cases: readonly Case[], frappe: string): string => poserFrappe(cases, frappe).map((l, i) => l ?? cases[i]?.lettre ?? "").join("");

/** La réponse telle que le clavier l’aurait écrite : seulement ses lettres, sans accent. */
export const lettresSeules = (mot: string): string => mot.normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase();

/** Le mot lu par un lecteur d’écran : « Mot de 8 lettres : C, vide, vide, O… ». */
export function lireCases(cases: readonly Case[]): string {
  const connues = cases.some((c) => c.lettre && !c.separateur);
  const signe = (l: string | null) => (l === " " ? "espace" : l === "-" ? "trait d’union" : "apostrophe");
  const detail = cases.map((c) => (c.separateur ? signe(c.lettre) : (c.lettre ?? "vide"))).join(", ");
  return `Mot de ${nombreDeLettres(cases)}\u00a0lettres${connues ? `\u00a0: ${detail}` : ""}`;
}

/** Côté d’une case pour que la rangée la plus longue tienne dans `largeur`, et toutes les rangées dans `hauteur`. */
export function coteDesCases(rangees: readonly Rangee[], largeur: number, ecart: number, max: number, hauteur = Infinity): number {
  const n = Math.max(1, ...rangees.map((r) => r.cases.length));
  const r = Math.max(1, rangees.length);
  // Les mesures de .tpt-sillon : 22 px au-dessus, 26 px entre deux rangées, 14 px de terre, des cases de 1 sur 1,12.
  const parHauteur = (hauteur - 22 - 26 * (r - 1) - 14 * r) / (1.12 * r);
  return Math.floor(Math.min(max, (largeur - ecart * (n - 1)) / n, parHauteur));
}
