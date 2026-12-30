// Quels noms écrire sur la carte, et où : plus on s’approche, plus il y en a, et jamais deux qui se touchent.
// Rien ici ne dessine : essais dans mini-jeux/balade-carte.test.ts.

import { versEcran, type PointCarte, type VueCarte } from "../../lib/gestes-carte.ts";
import { enDeuxLignes, nomPays } from "./noms-pays.ts";

export type GenreEtiquette = "pays" | "capitale" | "ville" | "mer" | "fleuve" | "lac" | "relief" | "axe";

export interface Boite {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Candidat {
  genre: GenreEtiquette;
  lignes: string[];
  /** Point nommé, en pixels du cadre. */
  x: number;
  y: number;
  taille: number;
  /** Le plus petit passe d’abord. */
  priorite: number;
  /** Les villes ont un point et leur nom à côté ; le reste s’écrit sur place, ou sous un pays trop petit. */
  place: "sur" | "sous" | "acote";
  /** Pour un pays : de combien le milieu du nom peut glisser, en largeur ou en hauteur, sans passer chez le voisin. */
  jeu?: PointCarte;
}

export interface Etiquette extends Candidat {
  /** Début, milieu ou fin de chaque ligne, et milieu de la première en hauteur. */
  aligne: "left" | "center" | "right";
  tx: number;
  ty: number;
  boite: Boite;
}

export type Mesure = (texte: string, genre: GenreEtiquette, taille: number) => number;

const INTERLIGNE = 1.15;
/** Rayon du point d’une ville, et vide laissé autour de chaque nom, pour un texte de 16 px. */
const POINT = 3;
const AIR = 4;

const touche = (a: Boite, b: Boite): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Les places à essayer autour de la place naturelle, d’un `pas` à la fois et sur un seul axe, de la plus proche à la plus loin. */
const ecarts = (jeu: PointCarte, pas: number): PointCarte[] =>
  Array.from({ length: 6 }, (_, i) => (i + 1) * pas)
    .flatMap((d) => [...(d <= jeu.y ? [{ x: 0, y: -d }, { x: 0, y: d }] : []), ...(d <= jeu.x ? [{ x: -d, y: 0 }, { x: d, y: 0 }] : [])]);

export interface Contraintes {
  /** Partie visible : un nom et son point s’y dessinent en entier, ou pas du tout. Ceux du dehors attendent qu’on y glisse. */
  ecran?: Boite;
  /** Têtes d’épingles et drapeau : aucun nom dessous. */
  obstacles?: readonly Boite[];
}

/** Pose les noms par ordre de priorité ; un nom qui en toucherait un autre, ou sortirait de la zone, est laissé de côté. */
export function placer(candidats: readonly Candidat[], mesurer: Mesure, zone: Boite, { ecran, obstacles = [] }: Contraintes = {}): Etiquette[] {
  const posees: Etiquette[] = [];
  const prises: Boite[] = [...obstacles];
  const dites = new Map<string, PointCarte[]>();
  const coupe = (b: Boite): boolean => ecran !== undefined && touche(b, ecran) && (b.x0 < ecran.x0 || b.x1 > ecran.x1 || b.y0 < ecran.y0 || b.y1 > ecran.y1);
  for (const c of [...candidats].sort((a, b) => a.priorite - b.priorite)) {
    const e = c.taille / 16;
    const texte = c.lignes.join(" ");
    // Luxembourg dans Luxembourg, ou deux bouts de la Panaméricaine : une fois suffit.
    if (dites.get(texte)?.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < 220 * e)) continue;
    const l = Math.max(...c.lignes.map((t) => mesurer(t, c.genre, c.taille)));
    const h = c.taille * INTERLIGNE * c.lignes.length;
    const ecart = (POINT + 4) * e;
    const places: [Etiquette["aligne"], number, number][] =
      c.place === "acote"
        ? [["left", c.x + ecart, c.y], ["right", c.x - ecart, c.y], ["center", c.x, c.y - ecart - h / 2], ["center", c.x, c.y + ecart + h / 2]]
        : c.place === "sous"
          // Sous un pays plus petit que son nom ; si une épingle y est, dessus ou au-dessus. Plus bas, on lirait le nom d’un autre.
          ? [0, -1.3, -2.4].map((n) => ["center", c.x, c.y + h / 2 + n * c.taille])
          // Une épingle, son trait ou le bord passe sur le nom : il s’écarte juste assez, sans quitter son pays.
          : [{ x: 0, y: 0 }, ...(c.jeu ? ecarts(c.jeu, c.taille / 2) : [])].map((d) => ["center", c.x + d.x, c.y + d.y]);
    for (const [aligne, tx, milieu] of places) {
      const x0 = aligne === "left" ? tx : aligne === "right" ? tx - l : tx - l / 2;
      const boite = { x0: x0 - AIR * e, y0: milieu - h / 2 - (AIR * e) / 2, x1: x0 + l + AIR * e, y1: milieu + h / 2 + (AIR * e) / 2 };
      const point = { x0: c.x - ecart, y0: c.y - ecart, x1: c.x + ecart, y1: c.y + ecart };
      if (boite.x0 < zone.x0 || boite.x1 > zone.x1 || boite.y0 < zone.y0 || boite.y1 > zone.y1) continue;
      if (coupe(boite) || (c.place === "acote" && coupe(point))) continue;
      if (prises.some((b) => touche(b, boite) || (c.place === "acote" && touche(b, point)))) continue;
      prises.push(boite);
      if (c.place === "acote") prises.push(point);
      dites.set(texte, [...(dites.get(texte) ?? []), { x: c.x, y: c.y }]);
      posees.push({ ...c, aligne, tx, ty: milieu - ((c.lignes.length - 1) * c.taille * INTERLIGNE) / 2, boite });
      break;
    }
  }
  return posees;
}

// ---------- Ce que la carte sait nommer ----------

export interface PaysNomme {
  nom: string;
  /** Où écrire le nom, et la place qu’il y a là, en unités de la carte. */
  x: number;
  y: number;
  l: number;
  h: number;
  aire: number;
}

export interface VilleNommee extends PointCarte {
  nom: string;
  rang: number;
  capitale: boolean;
}

/** Un nom qui suit un tracé (fleuve, axe) ou occupe un lieu (mer, massif, désert, lac). */
export interface NomNature {
  genre: Exclude<GenreEtiquette, "pays" | "capitale" | "ville">;
  nom: string;
  /** Zoom à partir duquel il s’écrit, et au-delà duquel il s’efface. */
  des: number;
  jusqua: number;
  /** Un seul point : il reste là. Plusieurs : le nom s’écrit au plus près du milieu de l’écran. */
  points: PointCarte[];
}

export interface Toponymes {
  pays: PaysNomme[];
  villes: VilleNommee[];
  nature: NomNature[];
}

/** Zoom, en pixels par unité pour un texte de 16 px, où chaque rang de ville apparaît. La Terre entière fait 0,4 sur un téléphone. */
export const VILLE_DES = [0, 1.7, 3.4, 6.5, 11] as const;
/** Une capitale se montre un peu avant une ville de son rang. */
const AVANCE_CAPITALE = 0.75;
/** À partir de là, même un pays plus petit que son nom est nommé. */
const PETIT_PAYS_DES = 9;

export interface Cadrage {
  vue: VueCarte;
  /** Zone où écrire, en pixels du cadre. */
  zone: Boite;
  /** Partie visible, pour choisir où nommer un fleuve ou un pays plus grand que l’écran. */
  ecran: Boite;
  /** Taille du plus petit texte : 16 px au téléphone, 36 px à la télé. */
  texte: number;
  /** Pays plus grand que l’écran, dont le point habituel est dehors : un point à l’intérieur, au milieu de ce qu’on en voit. */
  repli?: (p: PaysNomme) => PointCarte | null;
}

const dedans = (p: PointCarte, b: Boite): boolean => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1;

export function candidats(t: Toponymes, mesurer: Mesure, { vue, zone, ecran, texte, repli }: Cadrage): Candidat[] {
  const e = texte / 16;
  /** Le zoom rapporté à la taille du texte : la télé, qui écrit gros, attend d’être plus près. */
  const zoom = vue.k / e;
  const villes: Candidat[] = [];
  for (const v of t.villes) {
    if (zoom < (VILLE_DES[v.rang] ?? Infinity) * (v.capitale ? AVANCE_CAPITALE : 1)) continue;
    const p = versEcran(vue, v);
    if (dedans(p, zone)) villes.push({ genre: v.capitale ? "capitale" : "ville", lignes: [v.nom], ...p, taille: texte, priorite: 10 * v.rang + (v.capitale ? 0 : 5), place: "acote" });
  }
  const capitales = villes.filter((v) => v.genre === "capitale");
  const liste: Candidat[] = [...villes];
  for (const p of t.pays) {
    const ancre = versEcran(vue, p);
    let [l, h] = [p.l * vue.k, p.h * vue.k];
    let ici: PointCarte = ancre;
    let ailleurs: PointCarte | null = null;
    if (!dedans(ancre, ecran)) {
      ailleurs = l > (ecran.x1 - ecran.x0) / 4 ? (repli?.(p) ?? null) : null;
      if (ailleurs) [ici, l, h] = [ailleurs, ecran.x1 - ecran.x0, ecran.y1 - ecran.y0];
      else if (!dedans(ancre, zone)) continue;
    }
    const taille = texte * Math.max(1, Math.min(1.5, l / (texte * 14)));
    const large = (lignes: string[]) => Math.max(...lignes.map((x) => mesurer(x, "pays", taille)));
    const tient = (lignes: string[]) => large(lignes) <= l * 1.15 && lignes.length * taille <= h * 1.3;
    const deux = enDeuxLignes(p.nom);
    const lignes = tient([p.nom]) ? [p.nom] : tient(deux) ? deux : null;
    if (lignes) {
      // Le nom du pays laisse voir sa capitale : il monte ou descend d’un cran, s’il a la place.
      const [demiL, demiH] = [large(lignes) / 2 + 8 * e, (lignes.length * taille) / 2 + 8 * e];
      const libre = (dy: number) => !capitales.some((c) => Math.abs(c.x - ici.x) < demiL && Math.abs(c.y - ici.y - dy) < demiH);
      const dy = [0, -1, 1, -1.6, 1.6].map((n) => n * taille).find((d) => Math.abs(d) <= Math.max(h / 2, taille) && libre(d)) ?? 0;
      const jeu = ailleurs ? { x: 0, y: 2.4 * taille } : { x: Math.max(0, (l - large(lignes)) / 2), y: h / 2 - Math.abs(dy) };
      liste.push({ genre: "pays", lignes, x: ici.x, y: ici.y + dy, taille, priorite: -Math.min(9, p.aire / 2000), place: "sur", jeu });
    } else if (zoom >= PETIT_PAYS_DES) {
      liste.push({ genre: "pays", lignes: [p.nom], x: ancre.x, y: ancre.y + Math.min(h / 2, 24 * e) + 4 * e, taille: texte, priorite: 30 - Math.min(9, p.aire / 2000), place: "sous" });
    }
  }
  const milieu = { x: (ecran.x0 + ecran.x1) / 2, y: (ecran.y0 + ecran.y1) / 2 };
  for (const n of t.nature) {
    if (zoom < n.des || zoom > n.jusqua) continue;
    const p = n.points.map((q) => versEcran(vue, q)).filter((q) => dedans(q, n.points.length > 1 ? ecran : zone)).sort((a, b) => Math.hypot(a.x - milieu.x, a.y - milieu.y) - Math.hypot(b.x - milieu.x, b.y - milieu.y))[0];
    if (!p) continue;
    // Une mer passe devant les villes, un massif ou un fleuve derrière les grandes.
    const priorite = { mer: 9, relief: 22, fleuve: 24, lac: 26, axe: 28 }[n.genre];
    const deux = n.genre === "mer" || n.genre === "relief" ? enDeuxLignes(n.nom) : [n.nom];
    liste.push({ genre: n.genre, lignes: deux, ...p, taille: texte, priorite, place: "sur" });
  }
  return liste;
}

// ---------- Lecture des fichiers de données ----------

type Couple = [number, number];
/** `donnees/nature.json`, tel que l’écrit outils/balade-carte/fabriquer.mjs. Couples : latitude, longitude. */
export interface FichierNature {
  /** Par identifiant de world-atlas : code ISO, x, y, largeur et hauteur libres, aire. */
  pays: Record<string, [string, number, number, number, number, number]>;
  /** Suites « x, y » en dixièmes d’unité, par niveau de zoom ; les montagnes d’abord par hauteur. */
  semis: { montagnes: number[][][]; deserts: number[][]; forets: number[][] };
  deserts: [string, Couple[]][];
  forets: [string, Couple[]][];
  montagnes: [string, number, Couple][];
  fleuves: [string, number, Couple[]][];
  lacs: [string, number, Couple[]][];
  axes: [string, "rail" | "route" | "mer", Couple[]][];
  mers: [string, number, Couple][];
}
/** Par code ISO : nom, latitude, longitude, rang, capitale. */
export type FichierVilles = Record<string, [string, number, number, number, number][]>;

export function lireToponymes(nature: FichierNature, villes: FichierVilles, projeter: (p: { lat: number; lon: number }) => PointCarte): Toponymes {
  const pt = ([lat, lon]: Couple) => projeter({ lat, lon });
  const centre = (c: Couple[]): Couple => {
    const [a, b] = [c.map((p) => p[0]), c.map((p) => p[1])];
    return [(Math.min(...a) + Math.max(...a)) / 2, (Math.min(...b) + Math.max(...b)) / 2];
  };
  const jamais = Infinity;
  return {
    pays: Object.values(nature.pays).map(([iso, x, y, l, h, aire]) => ({ nom: nomPays(iso), x, y, l, h, aire })),
    villes: Object.values(villes).flatMap((v) => v.map(([nom, lat, lon, rang, capitale]) => ({ nom, rang, capitale: capitale === 1, ...projeter({ lat, lon }) }))),
    nature: [
      ...nature.mers.map(([nom, rang, p]): NomNature => ({ genre: "mer", nom, des: [0, 0.6, 2.2, 4][rang] ?? 4, jusqua: rang === 1 ? 12 : jamais, points: [pt(p)] })),
      ...nature.montagnes.map(([nom, haut, p]): NomNature => ({ genre: "relief", nom, des: [0, 6, 4.5, 2.6][haut] ?? 6, jusqua: jamais, points: [pt(p)] })),
      ...[...nature.deserts, ...nature.forets].flatMap(([nom, c]): NomNature[] => (nom ? [{ genre: "relief", nom, des: 3, jusqua: 14, points: [pt(centre(c))] }] : [])),
      ...nature.fleuves.map(([nom, rang, t]): NomNature => ({ genre: "fleuve", nom, des: [0, 3.5, 6, 10][rang] ?? 10, jusqua: jamais, points: t.map(pt) })),
      ...nature.lacs.map(([nom, rang, c]): NomNature => ({ genre: "lac", nom, des: [0, 6, 9, 12][rang] ?? 12, jusqua: jamais, points: [pt(centre(c))] })),
      ...nature.axes.map(([nom, genre, t]): NomNature => ({ genre: "axe", nom, des: genre === "mer" ? 2.6 : 4.5, jusqua: jamais, points: t.map(pt) })),
    ],
  };
}
