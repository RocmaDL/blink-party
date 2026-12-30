// Dessine la carte sur un canevas : terres, relief, eaux, grands axes et noms. Un appel, une image complète ; entre deux, la page
// se contente de déplacer l’image (carte.tsx), ce qui garde les gestes fluides sur un téléphone moyen.
// Les couleurs sont les jetons du jeu (styles/tokens.css), lus une fois : un canevas ne connaît pas les variables CSS.

import { geoPath, type GeoContext, type GeoPermissibleObjects } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import contours110 from "world-atlas/countries-110m.json";
import type { PointCarte, VueCarte } from "../../lib/gestes-carte";
import { candidats, lireToponymes, placer, type Boite, type FichierNature, type FichierVilles, type GenreEtiquette, type PaysNomme, type Toponymes } from "./etiquettes";
import { projection, projeter } from "./projection";

// ---------- Tracés ----------

interface Morceau extends Boite {
  chemin: Path2D;
  /** Identifiant du pays dans world-atlas ; absent d’un trait. */
  pays?: string;
}

/** Un Path2D qui retient ses bornes : on ne dessine que ce qui est à l’écran. */
class Crayon implements GeoContext {
  chemin = new Path2D();
  x0 = Infinity;
  y0 = Infinity;
  x1 = -Infinity;
  y1 = -Infinity;
  private noter(x: number, y: number): void {
    this.x0 = Math.min(this.x0, x);
    this.y0 = Math.min(this.y0, y);
    this.x1 = Math.max(this.x1, x);
    this.y1 = Math.max(this.y1, y);
  }
  beginPath(): void {}
  moveTo(x: number, y: number): void {
    this.noter(x, y);
    this.chemin.moveTo(x, y);
  }
  lineTo(x: number, y: number): void {
    this.noter(x, y);
    this.chemin.lineTo(x, y);
  }
  arc(x: number, y: number, r: number, a: number, b: number): void {
    this.chemin.arc(x, y, r, a, b);
  }
  closePath(): void {
    this.chemin.closePath();
  }
}

function tracer(forme: GeoPermissibleObjects): Crayon {
  const c = new Crayon();
  geoPath(projection, c)(forme);
  return c;
}

/** Les pays pour les remplir, puis les côtes et les frontières à part : un pays tracé entier repasserait sur les traits de ses voisins. */
type Contours = Record<"pays" | "cotes" | "frontieres", Morceau[]>;

/** Points d’un bout de côte : assez court pour laisser de côté ce qui est hors de l’écran. */
const BOUT = 200;

/** Les contours du monde, morceau par morceau : à l’appelant de souffler entre deux. */
function* contourner(monde: unknown): Generator<[keyof Contours, Morceau]> {
  const topo = monde as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const { countries } = topo.objects;
  for (const f of feature(topo, countries).features) {
    const pays = String(f.id ?? f.properties.name);
    const g = f.geometry;
    const polygones = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const coordinates of polygones) {
      const { chemin, x0, y0, x1, y1 } = tracer({ type: "Polygon", coordinates });
      yield ["pays", { chemin, x0, y0, x1, y1, pays }];
    }
  }
  for (const genre of ["cotes", "frontieres"] as const)
    for (const ligne of mesh(topo, countries, (a, b) => (a === b) === (genre === "cotes")).coordinates)
      for (let i = 0; i < ligne.length - 1; i += BOUT) yield [genre, tracer({ type: "LineString", coordinates: ligne.slice(i, i + BOUT + 1) })];
}

/** Courbe qui passe par tous les points (Catmull-Rom) : un fleuve n’a pas d’angles. */
function courbe(points: PointCarte[], ferme = false): Path2D {
  const p = new Path2D();
  const n = points.length;
  const a = (i: number): PointCarte => (ferme ? points[(i + n) % n]! : points[Math.max(0, Math.min(n - 1, i))]!);
  p.moveTo(a(0).x, a(0).y);
  for (let i = 0; i < (ferme ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [a(i - 1), a(i), a(i + 1), a(i + 2)];
    p.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
  }
  if (ferme) p.closePath();
  return p;
}

// ---------- Ce qui se charge après coup ----------

interface Detail {
  contours: Contours;
  toponymes: Toponymes;
  /** Identifiant world-atlas de chaque pays nommé : pour retrouver sa forme. */
  formeDe: Map<PaysNomme, string>;
  deserts: Path2D[];
  forets: Path2D[];
  fleuves: { rang: number; chemin: Path2D }[];
  lacs: { rang: number; chemin: Path2D }[];
  axes: { genre: "rail" | "route" | "mer"; chemin: Path2D }[];
  semis: FichierNature["semis"];
}

let grossiers: Contours | null = null;
let globe: Path2D | null = null;
let detail: Detail | null = null;
let enCours: Promise<void> | null = null;

const souffler = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

async function preparer(): Promise<void> {
  const [contours50, nature, villes] = await Promise.all([
    import("world-atlas/countries-50m.json").then((m): unknown => m.default),
    import("./donnees/nature.json").then((m) => m.default as unknown as FichierNature),
    import("./donnees/villes.json").then((m) => m.default as unknown as FichierVilles),
  ]);
  // Par tranches de 8 ms : la carte reste sous le doigt pendant que le détail se prépare.
  const contours: Contours = { pays: [], cotes: [], frontieres: [] };
  let tranche = performance.now();
  for (const [genre, m] of contourner(contours50)) {
    contours[genre].push(m);
    if (performance.now() - tranche < 8) continue;
    await souffler();
    tranche = performance.now();
  }
  const pt = ([lat, lon]: [number, number]) => projeter({ lat, lon });
  const toponymes = lireToponymes(nature, villes, projeter);
  const cles = Object.keys(nature.pays);
  detail = {
    contours,
    toponymes,
    formeDe: new Map(toponymes.pays.map((p, i) => [p, cles[i]!])),
    deserts: nature.deserts.map(([, c]) => courbe(c.map(pt), true)),
    forets: nature.forets.map(([, c]) => courbe(c.map(pt), true)),
    fleuves: nature.fleuves.map(([, rang, t]) => ({ rang, chemin: courbe(t.map(pt)) })),
    lacs: nature.lacs.map(([, rang, c]) => ({ rang, chemin: courbe(c.map(pt), true) })),
    axes: nature.axes.map(([, genre, t]) => ({ genre, chemin: courbe(t.map(pt)) })),
    semis: nature.semis,
  };
}

/** Charge noms, relief et contours fins (270 Ko compressés), une seule fois. Sans réseau, la carte simple reste jouable. */
export function chargerDetail(): Promise<void> {
  enCours ??= preparer().catch(() => {
    enCours = null; // la prochaine carte affichée réessaiera
  });
  return enCours;
}

// ---------- Couleurs et textes ----------

export interface Palette {
  mer: string;
  /** Les hauts-fonds, autour de chaque terre. */
  rive: string;
  terre: string;
  frontiere: string;
  encre: string;
  /** Noms des eaux douces, voies ferrées. */
  doux: string;
  /** Noms des reliefs et des routes : 4,9:1 sur la terre. */
  sable: string;
  desert: string;
  dune: string;
  foret: string;
  arbre: string;
  mont: string;
  ombre: string;
  police: string;
}

export function lirePalette(el: Element): Palette {
  const s = getComputedStyle(el);
  const j = (nom: string) => s.getPropertyValue(nom).trim();
  // Les sols de la télé, tous les cinq : la carte est du même monde que le reste du jeu.
  return {
    mer: j("--sol-ciel-vif"), rive: j("--sol-ciel"), terre: j("--papier"), frontiere: j("--bord"), encre: j("--encre"), doux: j("--encre-douce"), sable: j("--d-braise"),
    desert: j("--sol-peche"), dune: j("--sol-peche-vif"), foret: j("--sol-menthe"), arbre: j("--sol-menthe-vif"), mont: j("--sol-lilas"), ombre: j("--sol-lilas-vif"), police: j("--police-texte"),
  };
}

const GRAS: Record<GenreEtiquette, string> = { pays: "700", capitale: "700", ville: "400", mer: "italic 400", fleuve: "italic 400", lac: "italic 400", relief: "italic 400", axe: "italic 400" };
const police = (genre: GenreEtiquette, taille: number, p: Palette): string => `${GRAS[genre]} ${taille.toFixed(1)}px ${p.police}`;
const largeurs = new Map<string, number>();

/** Les polices de la page viennent d’arriver : les largeurs mesurées avant ne valent plus rien. */
export function oublierLargeurs(): void {
  largeurs.clear();
}

// ---------- Une image ----------

/** Zoom, pour un texte de 16 px, où chaque niveau du semis apparaît. */
const SEMIS_DES = [0.8, 1.8, 3.6, 7, 12];
/** À partir de là, les contours fins se voient. */
const FIN_DES = 1.9;

export interface Image {
  vue: VueCarte;
  largeur: number;
  hauteur: number;
  /** Débord dessiné autour du cadre, pour glisser sans découvrir de vide. */
  marge: number;
  dpr: number;
  /** Taille du plus petit nom, ou `null` pour un fond sans noms ni relief. */
  texte: number | null;
  /** `false` : le relief sans les noms. */
  noms: boolean;
  /** Ce que les épingles couvrent, en pixels du cadre. */
  obstacles?: readonly Boite[];
}

export function dessinerCarte(ctx: CanvasRenderingContext2D, p: Palette, image: Image): void {
  const { vue, largeur, hauteur, marge, dpr, texte, noms: nommer, obstacles } = image;
  if (!grossiers) {
    grossiers = { pays: [], cotes: [], frontieres: [] };
    for (const [genre, m] of contourner(contours110)) grossiers[genre].push(m);
  }
  globe ??= tracer({ type: "Sphere" }).chemin;
  const e = (texte ?? 16) / 16;
  const zoom = vue.k / e;
  const px = 1 / vue.k;
  const zone: Boite = { x0: -marge, y0: -marge, x1: largeur + marge, y1: hauteur + marge };
  const visible: Boite = { x0: (zone.x0 - vue.x) * px, y0: (zone.y0 - vue.y) * px, x1: (zone.x1 - vue.x) * px, y1: (zone.y1 - vue.y) * px };
  const aLEcran = (b: Boite) => b.x1 >= visible.x0 && b.x0 <= visible.x1 && b.y1 >= visible.y0 && b.y0 <= visible.y1;
  const carte = () => ctx.setTransform(dpr * vue.k, 0, 0, dpr * vue.k, dpr * (vue.x + marge), dpr * (vue.y + marge));
  const ecran = () => ctx.setTransform(dpr, 0, 0, dpr, dpr * marge, dpr * marge);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const d = texte === null ? null : detail;
  const contours = vue.k >= FIN_DES && detail ? detail.contours : grossiers;
  const terres = contours.pays.filter(aLEcran);
  carte();
  ctx.fillStyle = p.terre;
  for (const m of terres) ctx.fill(m.chemin);
  if (d) {
    // Teintes posées sur la terre seulement : leurs bords ne débordent pas en mer.
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = p.desert;
    ctx.globalAlpha = 0.5;
    for (const c of d.deserts) ctx.fill(c);
    ctx.fillStyle = p.foret;
    for (const c of d.forets) ctx.fill(c);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  if (d) {
    ctx.strokeStyle = p.mer;
    for (const f of d.fleuves) {
      if (zoom < [0, 1.2, 2.6, 5][f.rang]!) continue;
      ctx.lineWidth = ([0, 2.2, 1.7, 1.4][f.rang]! + Math.min(1.6, zoom / 10)) * e * px;
      ctx.stroke(f.chemin);
    }
  }
  // Les frontières seulement : la côte se lit à sa couleur, sans trait.
  ctx.strokeStyle = p.frontiere;
  ctx.lineWidth = (zoom < 1.5 ? 0.6 : 1) * e * px;
  for (const m of contours.frontieres) if (aLEcran(m)) ctx.stroke(m.chemin);
  if (d) {
    ctx.fillStyle = p.mer;
    for (const l of d.lacs) if (zoom >= [0, 0.8, 2, 4][l.rang]!) ctx.fill(l.chemin);
    if (zoom >= 1.5) {
      for (const a of d.axes) {
        if (a.genre === "mer") continue;
        // Une voie ferrée est un trait fin barré de traverses ; une route, des tirets.
        ctx.strokeStyle = a.genre === "rail" ? p.doux : p.dune;
        ctx.globalAlpha = 0.6;
        ctx.lineCap = "butt";
        ctx.lineWidth = 1.2 * e * px;
        ctx.setLineDash(a.genre === "rail" ? [] : [7 * e * px, 4 * e * px]);
        ctx.stroke(a.chemin);
        if (a.genre === "rail") {
          ctx.lineWidth = 5 * e * px;
          ctx.setLineDash([1.2 * e * px, 6 * e * px]);
          ctx.stroke(a.chemin);
        }
      }
      ctx.setLineDash([]);
      ctx.lineCap = "round";
      ctx.globalAlpha = 1;
    }
  }

  // Sous les terres : les hauts-fonds, les lignes maritimes, puis l’océan.
  ctx.globalCompositeOperation = "destination-over";
  ctx.strokeStyle = p.rive;
  ctx.lineWidth = Math.min(16, 5 + 3 * zoom) * e * px;
  for (const m of contours.cotes) if (aLEcran(m)) ctx.stroke(m.chemin);
  if (d && zoom >= 0.8) {
    ctx.strokeStyle = p.terre;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.6 * e * px;
    ctx.setLineDash([0.1 * px, 6 * e * px]);
    for (const a of d.axes) if (a.genre === "mer") ctx.stroke(a.chemin);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = p.mer;
  ctx.fill(globe);
  ctx.globalCompositeOperation = "source-over";
  if (!d || texte === null) return;

  // ---------- Relief ----------
  ecran();
  const semer = (niveaux: number[][], motif: (x: number, y: number) => void) => {
    niveaux.forEach((suite, n) => {
      if (zoom < SEMIS_DES[n]!) return;
      for (let i = 0; i < suite.length; i += 2) {
        const x = (suite[i]! / 10) * vue.k + vue.x;
        const y = (suite[i + 1]! / 10) * vue.k + vue.y;
        if (x > zone.x0 && x < zone.x1 && y > zone.y0 && y < zone.y1) motif(x, y);
      }
    });
  };
  const grossir = e * Math.min(1.35, 0.7 + zoom / 14);
  const [dunes, cimes, troncs] = [new Path2D(), new Path2D(), new Path2D()];
  semer(d.semis.deserts, (x, y) => {
    const r = 4 * grossir;
    dunes.moveTo(x - 2 * r, y);
    dunes.quadraticCurveTo(x - r, y - r, x, y);
    dunes.quadraticCurveTo(x + r, y - r, x + 2 * r, y);
  });
  ctx.strokeStyle = p.dune;
  ctx.lineWidth = 1.3 * grossir;
  ctx.stroke(dunes);
  semer(d.semis.forets, (x, y) => {
    const r = 4 * grossir;
    troncs.moveTo(x, y);
    troncs.lineTo(x, y + r * 0.8);
    cimes.moveTo(x, y - 2 * r);
    cimes.lineTo(x + r, y);
    cimes.lineTo(x - r, y);
    cimes.closePath();
  });
  ctx.strokeStyle = p.arbre;
  ctx.fillStyle = p.arbre;
  ctx.stroke(troncs);
  ctx.fill(cimes);
  const [jour, ombre, neige] = [new Path2D(), new Path2D(), new Path2D()];
  d.semis.montagnes.forEach((niveaux, i) =>
    semer(niveaux, (x, y) => {
      const h = (8 + 4 * i) * grossir;
      const l = h * 0.75;
      jour.moveTo(x, y - h);
      jour.lineTo(x - l, y);
      jour.lineTo(x, y);
      jour.closePath();
      ombre.moveTo(x, y - h);
      ombre.lineTo(x + l, y);
      ombre.lineTo(x, y);
      ombre.closePath();
      if (i < 2) return;
      neige.moveTo(x, y - h);
      neige.lineTo(x - l * 0.38, y - h * 0.62);
      neige.lineTo(x, y - h * 0.5);
      neige.lineTo(x + l * 0.38, y - h * 0.62);
      neige.closePath();
    }),
  );
  ctx.fillStyle = p.mont;
  ctx.fill(jour);
  ctx.fillStyle = p.ombre;
  ctx.fill(ombre);
  ctx.fillStyle = p.terre;
  ctx.fill(neige);

  // ---------- Noms ----------
  if (!nommer) return;
  const mesurer = (t: string, genre: GenreEtiquette, taille: number): number => {
    // Mesuré une fois à 100 px : la largeur suit la taille.
    const cle = `${GRAS[genre]}|${t}`;
    let l = largeurs.get(cle);
    if (l === undefined) {
      ctx.font = police(genre, 100, p);
      l = ctx.measureText(t).width;
      largeurs.set(cle, l);
    }
    return (l * taille) / 100;
  };
  const cadre: Boite = { x0: 0, y0: 0, x1: largeur, y1: hauteur };
  const repli = (pays: PaysNomme): PointCarte | null => {
    const formes = terres.filter((m) => m.pays === d.formeDe.get(pays));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vus: PointCarte[] = [];
    for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) {
      const q = { x: (largeur * i) / 8, y: (hauteur * j) / 8 };
      const [x, y] = [(q.x - vue.x) * px, (q.y - vue.y) * px];
      if (formes.some((m) => x >= m.x0 && x <= m.x1 && y >= m.y0 && y <= m.y1 && ctx.isPointInPath(m.chemin, x, y))) vus.push(q);
    }
    if (vus.length < 6) return null;
    const c = { x: vus.reduce((s, q) => s + q.x, 0) / vus.length, y: vus.reduce((s, q) => s + q.y, 0) / vus.length };
    return vus.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0]!;
  };
  const noms = placer(candidats(d.toponymes, mesurer, { vue, zone, ecran: cadre, texte, repli }), mesurer, zone, { ecran: cadre, obstacles });
  ecran();
  ctx.textBaseline = "middle";
  for (const n of noms) {
    if (n.place === "acote") {
      // Capitale : un point cerclé. Ville : un point plein.
      ctx.beginPath();
      ctx.arc(n.x, n.y, (n.genre === "capitale" ? 4 : 2.8) * e, 0, 2 * Math.PI);
      ctx.fillStyle = n.genre === "capitale" ? p.terre : p.encre;
      ctx.fill();
      ctx.lineWidth = (n.genre === "capitale" ? 2.4 : 1) * e;
      ctx.strokeStyle = n.genre === "capitale" ? p.encre : p.terre;
      ctx.stroke();
    }
    ctx.font = police(n.genre, n.taille, p);
    ctx.textAlign = n.aligne;
    ctx.lineWidth = 3.5 * e;
    ctx.strokeStyle = n.genre === "mer" ? p.mer : p.terre;
    ctx.fillStyle = n.genre === "fleuve" || n.genre === "lac" ? p.doux : n.genre === "axe" || n.genre === "relief" ? p.sable : p.encre;
    n.lignes.forEach((t, i) => {
      const y = n.ty + i * n.taille * 1.15;
      ctx.strokeText(t, n.tx, y);
      ctx.fillText(t, n.tx, y);
    });
  }
}
