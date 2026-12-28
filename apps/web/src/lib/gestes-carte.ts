// Déplacer, pincer et toucher une carte du doigt : tout le calcul, sans navigateur (essais : gestes-carte.test.ts).
// Le branchement sur un élément de la page est dans use-gestes-carte.ts. Rien ici ne connaît un jeu en particulier.
//
// Une vue dit où la carte est dessinée dans son cadre : point à l’écran = point de la carte × k + décalage.
//
// Chaque geste part d’une ancre (la vue, le milieu des doigts et leur écart au début du geste) et la vue se recalcule
// toujours depuis cette ancre. Ajouter de petits pas à la vue précédente perdait du zoom dès que l’écran prenait du retard.

export interface PointCarte {
  x: number;
  y: number;
}

export interface VueCarte {
  /** Zoom : pixels de l’écran par unité de la carte. */
  k: number;
  x: number;
  y: number;
}

export interface CadreCarte {
  /** Taille du cadre, en pixels. */
  largeur: number;
  hauteur: number;
  /** Taille de la carte, dans ses unités à elle. */
  carteL: number;
  carteH: number;
  kMin: number;
  kMax: number;
}

/** Au-delà, le doigt glisse ; en deçà, il a seulement tremblé. */
export const TOLERANCE_PX = 10;
/** Un doigt posé plus longtemps se repose : ce n’est pas un appui. */
export const APPUI_MAX_MS = 800;
const DOUBLE_MS = 300;
const DOUBLE_PX = 40;
/** Un doigt qui s’arrête avant de se lever ne lance pas la carte. */
const ELAN_FENETRE_MS = 80;
const ELAN_MIN = 0.25;

const entre = (min: number, v: number, max: number): number => Math.max(min, Math.min(max, v));

/** Zoom qui montre toute la carte dans le cadre. */
export function kEntiere(c: Pick<CadreCarte, "largeur" | "hauteur" | "carteL" | "carteH">): number {
  return Math.min(c.largeur / c.carteL, c.hauteur / c.carteH);
}

/** Zoom à partir duquel la carte remplit tout le cadre, sans bord vide. */
export function kPleine(c: Pick<CadreCarte, "largeur" | "hauteur" | "carteL" | "carteH">): number {
  return Math.max(c.largeur / c.carteL, c.hauteur / c.carteH);
}

function bornerAxe(decalage: number, cadre: number, carte: number): number {
  return carte <= cadre ? (cadre - carte) / 2 : entre(cadre - carte, decalage, 0);
}

/** La même vue, zoom dans ses limites et carte toujours dans le cadre (centrée quand elle est plus petite que lui). */
export function borner(v: VueCarte, c: CadreCarte): VueCarte {
  const k = entre(c.kMin, v.k, c.kMax);
  return { k, x: bornerAxe(v.x, c.largeur, c.carteL * k), y: bornerAxe(v.y, c.hauteur, c.carteH * k) };
}

export function versCarte(v: VueCarte, p: PointCarte): PointCarte {
  return { x: (p.x - v.x) / v.k, y: (p.y - v.y) / v.k };
}

export function versEcran(v: VueCarte, p: PointCarte): PointCarte {
  return { x: p.x * v.k + v.x, y: p.y * v.k + v.y };
}

/** Zoome de `facteur` ; ce qui se trouve sous `autour` (pixels du cadre) y reste. */
export function zoomerAutour(v: VueCarte, facteur: number, autour: PointCarte, c: CadreCarte): VueCarte {
  const k = entre(c.kMin, v.k * facteur, c.kMax);
  const p = versCarte(v, autour);
  return borner({ k, x: autour.x - p.x * k, y: autour.y - p.y * k }, c);
}

/** Vue qui montre tous ces points de la carte, avec `marge` pixels autour, sans zoomer au-delà de `kPlafond`. */
export function cadrer(points: readonly PointCarte[], c: CadreCarte, marge = 0, kPlafond = c.kMax): VueCarte {
  if (points.length === 0) return borner({ k: kPleine(c), x: 0, y: 0 }, c);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = entre(
    c.kMin,
    Math.min(Math.max(1, c.largeur - 2 * marge) / Math.max(1e-9, x1 - x0), Math.max(1, c.hauteur - 2 * marge) / Math.max(1e-9, y1 - y0)),
    Math.min(kPlafond, c.kMax),
  );
  return borner({ k, x: c.largeur / 2 - ((x0 + x1) / 2) * k, y: c.hauteur / 2 - ((y0 + y1) / 2) * k }, c);
}

/** De `a` (t = 0) à `b` (t = 1) : le zoom avance par rapports égaux, et le trajet reste droit à l’écran. */
export function interpoler(a: VueCarte, b: VueCarte, t: number): VueCarte {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const k = a.k * (b.k / a.k) ** t;
  // Part du chemin faite par le décalage : la même que celle du zoom, sinon la carte part de côté avant de revenir.
  const s = Math.abs(b.k - a.k) < 1e-9 * a.k ? t : (k - a.k) / (b.k - a.k);
  return { k, x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s };
}

/** Facteur de zoom d’un cran de molette ; `deltaMode` : 0 en pixels, 1 en lignes, 2 en pages. Pincer un pavé tactile envoie `ctrl`. */
export function facteurMolette(deltaY: number, deltaMode = 0, ctrl = false): number {
  const pixels = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1);
  return Math.exp(-entre(-240, pixels, 240) * (ctrl ? 0.01 : 0.002));
}

/** Ce qu’un doigt levé vient de demander, en pixels du cadre (ou en pixels par milliseconde pour l’élan). */
export type EffetGeste =
  | { genre: "appui"; x: number; y: number }
  /** Second appui au même endroit. Le premier a déjà été rendu : à qui l’a suivi de le défaire. */
  | { genre: "double"; x: number; y: number }
  | { genre: "elan"; vx: number; vy: number };

interface Doigt extends PointCarte {
  /** Où il s’est posé, et quand. */
  x0: number;
  y0: number;
  t0: number;
}

/**
 * Suit les doigts posés sur la carte. Trois événements à lui donner, avec l’heure en millisecondes ; il rend la nouvelle
 * vue (déjà bornée) pendant le geste, et l’effet éventuel quand un doigt se lève.
 */
export class GestesCarte {
  private doigts = new Map<number, Doigt>();
  private ancre: { vue: VueCarte; centre: PointCarte; ecart: number } | null = null;
  /** Le geste a dépassé la tolérance, ou a compté deux doigts : il ne posera rien, même s’il finit par un doigt immobile. */
  private bouge = false;
  private dernierAppui: { x: number; y: number; t: number } | null = null;
  private trace: { x: number; y: number; t: number }[] = [];

  /** Doigts posés en ce moment. */
  get nombre(): number {
    return this.doigts.size;
  }

  appuyer(id: number, p: PointCarte, t: number, vue: VueCarte): void {
    if (this.doigts.size === 0) this.bouge = false;
    this.doigts.set(id, { ...p, x0: p.x, y0: p.y, t0: t });
    if (this.doigts.size > 1) this.bouge = true;
    this.trace = [];
    this.ancrer(vue);
  }

  /** Nouvelle vue, ou `null` si rien ne doit bouger (doigt inconnu, ou simple tremblement). */
  deplacer(id: number, p: PointCarte, t: number, vue: VueCarte, c: CadreCarte): VueCarte | null {
    const d = this.doigts.get(id);
    if (!d || !this.ancre) return null;
    d.x = p.x;
    d.y = p.y;
    if (!this.bouge) {
      if (Math.hypot(p.x - d.x0, p.y - d.y0) <= TOLERANCE_PX) return null;
      // La carte part d’ici, sans sauter des pixels de la tolérance.
      this.bouge = true;
      this.ancrer(vue);
    }
    const { centre, ecart } = this.mesure();
    if (this.doigts.size === 1) this.trace = [...this.trace.filter((q) => t - q.t <= ELAN_FENETRE_MS), { ...p, t }];
    const a = this.ancre;
    const k = a.ecart > 0 && ecart > 0 ? entre(c.kMin, (a.vue.k * ecart) / a.ecart, c.kMax) : a.vue.k;
    const p0 = versCarte(a.vue, a.centre);
    return borner({ k, x: centre.x - p0.x * k, y: centre.y - p0.y * k }, c);
  }

  relever(id: number, p: PointCarte, t: number, vue: VueCarte): EffetGeste | null {
    const d = this.doigts.get(id);
    if (!d) return null;
    this.doigts.delete(id);
    if (this.doigts.size > 0) {
      // Il reste un doigt après un pincement : la carte le suit depuis là où il est.
      this.trace = [];
      this.ancrer(vue);
      return null;
    }
    this.ancre = null;
    if (this.bouge) {
      this.dernierAppui = null;
      return this.elan(p, t);
    }
    if (t - d.t0 > APPUI_MAX_MS || Math.hypot(p.x - d.x0, p.y - d.y0) > TOLERANCE_PX) return null;
    const avant = this.dernierAppui;
    if (avant && t - avant.t <= DOUBLE_MS && Math.hypot(p.x - avant.x, p.y - avant.y) <= DOUBLE_PX) {
      this.dernierAppui = null; // un troisième appui recommence un compte
      return { genre: "double", x: p.x, y: p.y };
    }
    this.dernierAppui = { ...p, t };
    return { genre: "appui", x: p.x, y: p.y };
  }

  /** Le système a repris le doigt (appel, bord de l’écran) : le geste s’arrête sans rien demander. */
  annuler(id: number, vue: VueCarte): void {
    if (!this.doigts.delete(id)) return;
    this.bouge = true;
    this.ancrer(vue);
  }

  /** Oublie tout : un doigt levé hors de la page ne doit pas rester posé pour toujours. */
  vider(): void {
    this.doigts.clear();
    this.ancre = null;
    this.trace = [];
  }

  private mesure(): { centre: PointCarte; ecart: number } {
    const [a, b] = [...this.doigts.values()];
    if (!a) return { centre: { x: 0, y: 0 }, ecart: 0 };
    if (!b) return { centre: { x: a.x, y: a.y }, ecart: 0 };
    return { centre: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, ecart: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  private ancrer(vue: VueCarte): void {
    this.ancre = this.doigts.size > 0 ? { vue, ...this.mesure() } : null;
  }

  private elan(p: PointCarte, t: number): EffetGeste | null {
    const debut = this.trace.find((q) => t - q.t <= ELAN_FENETRE_MS);
    this.trace = [];
    if (!debut || t - debut.t < 8) return null;
    const vx = (p.x - debut.x) / (t - debut.t);
    const vy = (p.y - debut.y) / (t - debut.t);
    return Math.hypot(vx, vy) < ELAN_MIN ? null : { genre: "elan", vx, vy };
  }
}
