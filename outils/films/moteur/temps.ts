// Le temps des films : durées des répliques (vraies ou estimées), instants des mots, et de quoi animer.
// Une image est une fonction du temps t : ni hasard, ni horloge, ni état gardé d’une image à l’autre.

export const OUVERTURE = 0.55;
export const FERMETURE = 0.55;

export interface Replique { cle: string; texte: string; a: number; b: number }
export interface Bruit { t: number; son: string; /** en dB */ gain?: number; /** hauteur : 1 = normale */ vitesse?: number; /** coupe le son après n secondes */ duree?: number }
/** Le sol d’un film : celui de son mini-jeu (apps/web/src/mini-jeux/index.ts). */
export type Sol = "ciel" | "menthe" | "peche" | "rose" | "lilas";
export interface Definition {
  id: string;
  sol: Sol;
  /** Clés des répliques, dans l’ordre du film. */
  voix: string[];
  /** Silence après chaque réplique, en secondes (0,35 par défaut). */
  pauses?: Record<number, number>;
  /** Temps minimal entre le début d’une réplique et la suite, quand l’image a besoin de plus de temps que la voix. */
  minima?: Record<number, number>;
  /** Temps laissé après la dernière réplique, avant la fermeture. */
  queue?: number;
  musique: { fichier: string; de?: number; gain?: number };
  scene: (t: number, m: Montage) => React.ReactNode;
  sons: (m: Montage) => Bruit[];
}

export class Montage {
  readonly r: Replique[] = [];
  readonly duree: number;
  /** Début de la fermeture des paupières. */
  readonly fin: number;
  constructor(readonly def: Definition, textes: Record<string, string>, durees: Record<string, number>, private mots: Record<string, { mot: string; debut: number }[]>) {
    let t = 0.45;
    def.voix.forEach((cle, i) => {
      const texte = textes[cle];
      if (!texte) throw new Error(`réplique inconnue : ${cle}`);
      const d = durees[cle] ?? texte.length / 15.5;
      this.r.push({ cle, texte, a: t, b: t + d });
      t += Math.max(d + (def.pauses?.[i + 1] ?? 0.35), def.minima?.[i + 1] ?? 0);
    });
    const dernier = this.r[this.r.length - 1]!;
    this.fin = Math.max(dernier.b + (def.queue ?? 0.7), dernier.a + (def.minima?.[this.r.length] ?? 0));
    // La durée tombe sur une image entière.
    this.duree = Math.ceil((this.fin + FERMETURE) * 30) / 30;
  }
  /** Début (a) et fin (b) de la réplique n, à partir de 1. */
  v(n: number): Replique { const r = this.r[n - 1]; if (!r) throw new Error(`pas de réplique ${n}`); return r; }
  /** Instant où un mot est dit dans la réplique n. Sans transcription : sa place dans le texte. `rang` : 0 pour la première fois. */
  mot(n: number, mot: string, rang = 0): number {
    const r = this.v(n), net = (s: string) => s.toLowerCase().normalize("NFD").replace(/œ/g, "oe").replace(/[^a-z0-9]/g, "");
    let k = -1;
    const bas = r.texte.toLowerCase();
    for (let i = 0; i <= rang; i++) k = bas.indexOf(mot.toLowerCase(), k + 1);
    if (k < 0) throw new Error(`« ${mot} » n’est pas dans la réplique ${n} de ${this.def.id}`);
    const attendu = r.a + (r.b - r.a) * (k / r.texte.length);
    const premier = net(mot.split(/[\s\u00a0]/)[0]!.replace(/^[a-zA-Z]{1,2}[’']/, ""));
    let mieux: number | null = null;
    for (const m of this.mots[r.cle] ?? []) {
      const dit = net(m.mot.replace(/^\s*[a-zA-Z]{1,2}[’']/, ""));
      const x = r.a + m.debut;
      if (dit.startsWith(premier.slice(0, 6)) && Math.abs(x - attendu) < 1.6 && (mieux === null || Math.abs(x - attendu) < Math.abs(mieux - attendu))) mieux = x;
    }
    return mieux ?? attendu;
  }
}

// ---------- Courbes ----------
export const borne = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x));
export const mele = (a: number, b: number, e: number): number => a + (b - a) * e;
export const COURBES = {
  lin: (t: number) => t,
  sortie: (t: number) => 1 - (1 - t) ** 3,
  vive: (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  entree: (t: number) => t ** 3,
  douce: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  rebond: (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  recul: (t: number) => 2.70158 * t ** 3 - 1.70158 * t ** 2,
  sol: (t: number) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
} as const;
export type Courbe = keyof typeof COURBES;
/** Avancement adouci, de 0 à 1, entre `debut` et `debut + duree`. */
export const av = (t: number, debut: number, duree: number, c: Courbe = "sortie"): number => COURBES[c](duree > 0 ? borne((t - debut) / duree) : t >= debut ? 1 : 0);
/** Monte à `a`, redescend à `b`. */
export const fenetre = (t: number, a: number, b: number, entree = 0.3, sortie = 0.3): number => av(t, a, entree) * (1 - av(t, b, sortie, "entree"));
/** Valeur qui passe par des repères : [[instant, valeur, durée du trajet, courbe], …]. Le premier donne le départ. */
export function trajet(t: number, reperes: readonly (readonly [number, number, number?, Courbe?])[]): number {
  let v = reperes[0]![1];
  for (let i = 1; i < reperes.length; i++) { const [a, x, d = 0.5, c = "douce"] = reperes[i]!; if (t < a) break; v = mele(v, x, av(t, a, d, c)); }
  return v;
}
/** Apparition en ressort : 0 avant `a`, dépasse 1, puis se pose. */
export const ressort = (t: number, a: number, raideur = 6.5, frequence = 1.7): number => (t <= a ? 0 : 1 - Math.exp(-raideur * (t - a)) * Math.cos(2 * Math.PI * frequence * (t - a)));
/** Secousse qui s’éteint après `a`. */
export const secousse = (t: number, a: number, force: number, tenue = 5): number => (t < a ? 0 : force * Math.exp(-tenue * (t - a)) * Math.sin((t - a) * 52));
/** Hasard fixe, de 0 à 1. */
export function alea(i: number, graine = 0): number {
  let x = Math.imul(i + 1, 374_761_393) ^ Math.imul(graine + 1, 668_265_263);
  x = Math.imul(x ^ (x >>> 13), 1_274_126_177);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}
/** Flottement lent et irrégulier, de −1 à 1. */
export const flotte = (t: number, graine = 0, vitesse = 1): number => 0.6 * Math.sin(t * 1.3 * vitesse + graine * 2.1) + 0.4 * Math.sin(t * 2.17 * vitesse + graine * 4.7);

/** Un pion qui saute de point en point. Renvoie sa place, sa hauteur au-dessus du sol, et son écrasement (1 : au repos). */
export function sauts(t: number, points: readonly { t: number; x: number; y: number }[], duree = 0.42, hauteur = 90): { x: number; y: number; haut: number; ecrase: number; sens: number } {
  let i = 0;
  while (i + 1 < points.length && t >= points[i + 1]!.t) i++;
  const p = points[i]!, avant = points[i - 1] ?? p;
  // `t` d’un point : le moment où l’on s’y pose.
  const suite = points[i + 1];
  if (suite && t > suite.t - duree) {
    const q = (t - (suite.t - duree)) / duree, x = mele(p.x, suite.x, q), sol = mele(p.y, suite.y, q);
    return { x, y: sol, haut: hauteur * 4 * q * (1 - q), ecrase: 1 + 0.16 * Math.sin(Math.PI * Math.min(1, q * 1.5)), sens: Math.sign(suite.x - p.x) || 1 };
  }
  const u = t - p.t, pose = i > 0 && u >= 0 ? -0.24 * Math.exp(-9 * u) * Math.cos(u * 20) : 0;
  const elan = suite ? -0.14 * av(t, suite.t - duree - 0.1, 0.1) : 0;
  return { x: p.x, y: p.y, haut: 0, ecrase: 1 + pose + elan, sens: Math.sign(p.x - avant.x) || 1 };
}
