// Dessins communs aux films, en SVG, dans un cadre de 1280 × 720. Les pions, le Blink, les cases, les dés et les pièces sont
// ceux du jeu (apps/web/src/da) ; le reste suit DESIGN.md : un sol clair, des aplats, le haut en arc comme une paupière,
// le trait d’encre aux dessins seulement, le jaune au Blink.
import type { ReactNode } from "react";
import type { Astre, Couleur, TypeCase } from "@blink/shared";
import { FORMES_CASE, SymboleCase } from "../../../apps/web/src/da/cases";
import { PIONS_SVG } from "../../../apps/web/src/da/svg.generated";
import JETONS from "jetons";
import { alea, av, borne, COURBES, fenetre, flotte, mele, ressort, type Sol } from "./temps";

export const L = 1280;
export const H = 720;
/** Une couleur du projet, lue dans tokens.css au lancement : rien n’est recopié ici. */
export function jeton(nom: string): string { const v = JETONS[nom]; if (!v) throw new Error(`couleur inconnue : ${nom}`); return RESOUDRE(v); }
export const C = {
  outremer: jeton("--c-outremer"), nuit: jeton("--c-nuit"), rue: jeton("--c-rue"), releve: jeton("--c-releve"), trait: jeton("--c-trait"), lampe: jeton("--c-lampe"),
  brume: jeton("--c-brume"), store: jeton("--c-store"), blink: jeton("--c-blink"), argent: jeton("--c-argent"), argentFonce: jeton("--c-argent-fonce"), bleue: jeton("--c-case-bleue"),
  boutique: jeton("--c-boutique"), ambre: jeton("--d-ambre"), terre: jeton("--d-terre"), braise: jeton("--d-braise"), allee: jeton("--d-allee"), tomate: jeton("--j-tomate"),
  ciel: jeton("--j-ciel"), pomme: jeton("--j-pomme"), lilas: jeton("--j-lilas"), mandarine: jeton("--j-mandarine"), lagon: jeton("--j-lagon"), rose: jeton("--j-rose"),
  lune: jeton("--j-lune"),
  // Rôles de l’interface.
  encre: jeton("--encre"), douce: jeton("--encre-douce"), papier: jeton("--papier"), creux: jeton("--creux"), presse: jeton("--creux-presse"), bord: jeton("--bord"), perte: jeton("--perte"),
} as const;
/** Les sols du jeu : le pâle porte la scène, le vif fait la colline et les paupières. */
export const SOLS = {
  ciel: [jeton("--sol-ciel"), jeton("--sol-ciel-vif")], menthe: [jeton("--sol-menthe"), jeton("--sol-menthe-vif")], peche: [jeton("--sol-peche"), jeton("--sol-peche-vif")],
  rose: [jeton("--sol-rose"), jeton("--sol-rose-vif")], lilas: [jeton("--sol-lilas"), jeton("--sol-lilas-vif")],
} as const satisfies Record<Sol, readonly [string, string]>;
/** Celui du film en cours. Le moteur le pose avant la première image. */
export const SOL = { pale: SOLS.ciel[0] as string, vif: SOLS.ciel[1] as string };
export const poserSol = (nom: Sol): void => { [SOL.pale, SOL.vif] = SOLS[nom]; };
export const TEINTE: Record<Couleur, string> = { tomate: C.tomate, ciel: C.ciel, pomme: C.pomme, lilas: C.lilas, mandarine: C.mandarine, lagon: C.lagon, rose: C.rose, lune: C.lune, canard: C.canard, caramel: C.caramel };

/** La troupe des films. La première est la joueuse dont on voit le téléphone. */
export const TROUPE = [
  { astre: "comete", couleur: "pomme" }, { astre: "anneau", couleur: "tomate" }, { astre: "nuage", couleur: "lagon" }, { astre: "soleil", couleur: "mandarine" },
  { astre: "caillou", couleur: "lilas" }, { astre: "satellite", couleur: "rose" }, { astre: "croissant", couleur: "ciel" }, { astre: "fusee", couleur: "lune" },
] as const satisfies readonly { astre: Astre; couleur: Couleur }[];
export type Perso = { astre: Astre; couleur: Couleur };

// ---------- Boîtes ----------
interface Pose { x?: number; y?: number; e?: number; ex?: number; ey?: number; rot?: number; op?: number }
/** Groupe posé en (x, y), agrandi de `e`, tourné de `rot` degrés. Rien si invisible. */
export function G({ x = 0, y = 0, e = 1, ex = 1, ey = 1, rot = 0, op = 1, clip, children }: Pose & { clip?: string; children?: ReactNode }) {
  if (op <= 0.003 || Math.abs(e) < 0.002) return null;
  const n = (v: number) => +v.toFixed(3);
  return <g transform={`translate(${n(x)} ${n(y)})${rot ? ` rotate(${n(rot)})` : ""}${e !== 1 || ex !== 1 || ey !== 1 ? ` scale(${n(e * ex)} ${n(e * ey)})` : ""}`} opacity={op < 1 ? n(op) : undefined} clipPath={clip ? `url(#${clip})` : undefined}>{children}</g>;
}
/** Un dessin du jeu (composant React rendant un <svg viewBox="0 0 b b">), centré en (x, y), de côté `taille`. */
export function Jeu({ taille, boite = 120, children, ...pose }: Pose & { taille: number; boite?: number; children: ReactNode }) {
  return <G {...pose}><svg x={-taille / 2} y={-taille / 2} width={taille} height={taille} viewBox={`0 0 ${boite} ${boite}`} overflow="visible">{children}</svg></G>;
}

/** La forme du jeu : le haut en arc, comme une paupière, les coins du bas ronds. Coin haut gauche en (0, 0). */
export function paupiere(l: number, h: number, arc = Math.min(44, h * 0.18), coin = 22): string {
  const r = Math.min(coin, l / 2, h - arc);
  return `M0 ${arc}A${l / 2} ${arc} 0 0 1 ${l} ${arc}V${h - r}Q${l} ${h} ${l - r} ${h}H${r}Q0 ${h} 0 ${h - r}Z`;
}
/** Un bloc à cette forme, centré en (x, y) ; son contenu part de son centre. `tranche` : le bas d’une touche, vu de face. */
export function Bloc({ l, h, fond = C.papier, arc, coin, tranche = 0, children, ...pose }: Pose & { l: number; h: number; fond?: string; arc?: number; coin?: number; tranche?: number; children?: ReactNode }) {
  return (
    <G {...pose}>
      <g transform={`translate(${-l / 2} ${-h / 2})`}>{tranche > 0 && <path d={paupiere(l, h, arc, coin)} fill={melange(fond, C.encre, fond === C.creux || fond === C.papier ? 0.1 : 0.19)} />}<path d={paupiere(l, h - tranche, arc, coin)} fill={fond} /></g>
      {children}
    </G>
  );
}

// ---------- Images ----------
/** Remplies par le moteur : adresse intégrée, largeur et hauteur de chaque image demandée. */
export const IMAGES: Record<string, { url: string; l: number; h: number }> = {};
export const IMAGES_VOULUES = new Set<string>();
/** Image du jeu (`objets/bouclier.webp`, chemin depuis apps/web/public) ou écran du dossier `ecrans/`. (x, y) : coin haut gauche. */
export function Image({ nom, x = 0, y = 0, l, h }: { nom: string; x?: number; y?: number; l: number; h?: number }) {
  const i = IMAGES[nom];
  if (!i) { IMAGES_VOULUES.add(nom); return null; }
  return <image href={i.url} x={x} y={y} width={l} height={h ?? (l * i.h) / i.l} preserveAspectRatio="none" />;
}
/** Un objet de la boutique, centré. */
export const Objet = ({ id, taille, ...pose }: Pose & { id: string; taille: number }) => <G {...pose}><Image nom={`objets/${id}.webp`} x={-taille / 2} y={-taille / 2} l={taille} /></G>;

// ---------- Lettres ----------
type Police = "titre" | "texte" | "texte4";
type Lettres = Record<Police, { em: number; capitale: number; signes: Record<string, [number, string]> }>;
let LETTRES: Lettres;
export const chargerLettres = (l: unknown): void => { LETTRES = l as Lettres; };
export function largeur(texte: string, taille: number, police: Police = "titre", approche = 0): number {
  const p = LETTRES[police];
  return [...texte].reduce((s, c) => s + ((p.signes[c]?.[0] ?? p.em * 0.5) / p.em + approche) * taille, 0) - approche * taille;
}
/** Texte tracé : (x, y) est sur la ligne de base. `ancre` : g (gauche), m (milieu), d (droite). `lettre` place chaque signe. */
export function T({ children, x = 0, y = 0, taille, police = "titre", ancre = "m", couleur = C.encre, contour = 0, teinteContour = C.papier, approche = 0, max, lettre }: { children: string | number | readonly (string | number)[]; x?: number; y?: number; taille: number; police?: Police; ancre?: "g" | "m" | "d"; couleur?: string; contour?: number; teinteContour?: string; approche?: number; max?: number; lettre?: (i: number, n: number) => Pose }) {
  const texte = Array.isArray(children) ? children.join("") : String(children), p = LETTRES[police];
  let corps = taille;
  const plein = largeur(texte, corps, police, approche);
  if (max && plein > max) corps *= max / plein;
  const l = Math.min(plein, max ?? Infinity), k = corps / p.em, signes = [...texte];
  let u = ancre === "g" ? x : ancre === "m" ? x - l / 2 : x - l;
  const places = signes.map((c, i) => { const g = p.signes[c]; const a = u; const w = ((g?.[0] ?? p.em * 0.5) / p.em) * corps; u += w + approche * corps; return { i, a, w, d: g?.[1] ?? "" }; });
  const peindre = (dessous: boolean) => places.map(({ i, a, w, d }) => {
    if (!d) return null;
    const m = lettre?.(i, signes.length) ?? {}, trait = dessous ? { fill: teinteContour, stroke: teinteContour, strokeWidth: (contour * 2) / k, strokeLinejoin: "round" as const } : { fill: couleur };
    return <G key={i} x={a + w / 2 + (m.x ?? 0)} y={y + (m.y ?? 0)} e={m.e ?? 1} rot={m.rot ?? 0} op={m.op ?? 1}><path d={d} transform={`translate(${(-w / 2).toFixed(2)} 0) scale(${k.toFixed(5)} ${(-k).toFixed(5)})`} {...trait} /></G>;
  });
  return <>{contour > 0 && peindre(true)}{peindre(false)}</>;
}

// ---------- Personnages ----------
/** Les humeurs du jeu (apps/web/src/styles/mouvement.css) : bravo, perdu, il joue, il prépare un coup, il dort, il n’en revient pas. */
export type Humeur = "clin" | "decu" | "concentre" | "malin" | "dort" | "surpris";
/** Où s’arrête la paupière sous le milieu de l’œil, et comment elle penche, œil par œil. */
const PAUPIERES: Partial<Record<Humeur, readonly (readonly [number, number] | null)[]>> = { decu: [[-2.5, -22], [-2.5, 22]], concentre: [[-4, 9], [-4, -9]], malin: [null, [-0.5, -10]] };
/** Un pion du jeu, posé sur son pied en (x, y). `regard` : direction des yeux, de −1 à 1. `clin` : paupières, 0 ouvert, 1 fermé. `ecrase` : 1 au repos, plus grand étiré. `suie` : il a sauté, seuls ses yeux restent blancs. */
export function Pion({ astre, couleur, x = 0, y = 0, taille = 120, regard = [0, 0], clin = 0, humeur, ecrase = 1, rot = 0, op = 1, haut = 0, ombre = true, children, gris = 0, suie = false }: Perso & { x?: number; y?: number; taille?: number; regard?: readonly [number, number] | number[]; clin?: number; humeur?: Humeur; ecrase?: number; rot?: number; op?: number; haut?: number; ombre?: boolean; gris?: number; suie?: boolean; children?: ReactNode }) {
  const brut = PIONS_SVG[astre]!, teinte = suie ? C.nuit : gris ? melange(TEINTE[couleur], SOL.pale, gris) : TEINTE[couleur], e = taille / 120;
  let s = brut.slice(brut.indexOf(">") + 1, brut.lastIndexOf("</svg>")).replaceAll("currentColor", teinte);
  const n = s.indexOf('<g class="yeux">');
  let yeux = s.slice(n);
  const [rx, ry] = [borne(regard[0] ?? 0, -1, 1) * 3.4, borne(regard[1] ?? 0, -1, 1) * 4.2];
  const centres = [...yeux.matchAll(/<ellipse cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => [+m[1]!, +m[2]!] as const);
  const ferme = (i: number) => humeur === "dort" || (humeur === "clin" && i === 1);
  let i = 0, j = 0;
  yeux = yeux.replace(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"[^>]*\/>/g, (tout, a, b, r) => (ferme(i++) ? "" : tout.replace(/cx="[\d.]+" cy="[\d.]+" r="[\d.]+"/, `cx="${(+a - 1.2 + rx).toFixed(2)}" cy="${(+b - 1.5 + ry).toFixed(2)}" r="${humeur === "surpris" ? (+r * 0.76).toFixed(2) : r}"`)));
  yeux = yeux.replace(/<ellipse [^>]*\/>/g, (tout) => (ferme(j++) ? "" : tout));
  yeux = clin < 0.04 || humeur === "clin" || humeur === "dort" ? yeux.replace(/<g class="paupieres">.*?<\/g>/, "") : yeux.replace(/height="25"/g, `height="${(25 * borne(clin)).toFixed(2)}"`);
  if (humeur === "surpris") { const [mx, my] = [(centres[0]![0] + centres[1]![0]) / 2, (centres[0]![1] + centres[1]![1]) / 2]; yeux = yeux.replace('<g class="yeux">', `<g class="yeux" transform="translate(${mx} ${my}) scale(1.14) translate(${-mx} ${-my})">`); }
  s = s.slice(0, n) + yeux;
  const ey = ecrase, ex = 1 / Math.sqrt(Math.max(0.2, ecrase)), id = `oe${astre}${Math.round(x)}-${Math.round(y)}-${Math.round(taille)}`, trait = { fill: "none", stroke: C.nuit, strokeWidth: 4.7, strokeLinecap: "round" } as const;
  return (
    <G x={x} y={y} op={op}>
      {ombre && <ellipse cx={0} cy={2 * e} rx={(34 - Math.min(16, haut / 12)) * e} ry={(9 - Math.min(5, haut / 40)) * e} fill={C.encre} opacity={0.16} />}
      <G y={-haut} e={e} ex={ex} ey={ey} rot={rot}>
        <g transform="translate(-60 -102)">
          <g dangerouslySetInnerHTML={{ __html: s }} />
          {centres.map(([a, b], k) => {
            if (ferme(k)) return <path key={k} d={humeur === "clin" ? `M${a - 8} ${b + 4}Q${a} ${b - 9} ${a + 8} ${b + 4}` : `M${a - 7} ${b - 1}Q${a} ${b + 9} ${a + 7} ${b - 1}`} {...trait} />;
            const p = humeur && PAUPIERES[humeur]?.[k]; if (!p) return null;
            return <g key={k}><clipPath id={`${id}-${k}`}><ellipse cx={a} cy={b} rx={10.5} ry={12.5} /></clipPath><g clipPath={`url(#${id}-${k})`}><rect x={a - 16} y={b + p[0] - 30} width={32} height={30} transform={`rotate(${p[1]} ${a} ${b + p[0]})`} fill={teinte} stroke={C.nuit} strokeWidth={3.5} /></g></g>;
          })}
          {children}
        </g>
      </G>
    </G>
  );
}
/** Clignement naturel d’un pion, à son rythme. */
export function cligne(t: number, graine: number): number {
  const p = 2.6 + alea(graine, 3) * 2, u = (t + alea(graine, 9) * p) % p;
  return u < 0.18 ? Math.sin((u / 0.18) * Math.PI) : 0;
}
/** Regard vers un point, pour un pion posé en (x, y). */
export function vers(x: number, y: number, cx: number, cy: number): [number, number] {
  const d = Math.hypot(cx - x, cy - y) || 1;
  return [(cx - x) / d, (cy - y) / d];
}
export function melange(a: string, b: string, q: number): string {
  const v = (s: string, i: number) => parseInt(s.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2].map((i) => Math.round(mele(v(a, i), v(b, i), q)).toString(16).padStart(2, "0")).join("")}`;
}

/** Le Blink, centré en (x, y). `clin` : 0 ouvert, 1 fermé. `cils` : leur couleur, à éclaircir la nuit. */
export function Blink({ x = 0, y = 0, l, clin = 0, rot = 0, op = 1, regard = [0, 0], cils = C.nuit }: { x?: number; y?: number; l: number; clin?: number; rot?: number; op?: number; regard?: number[]; cils?: string }) {
  const h = mele(-6, 78, borne(clin)), id = `bk${Math.round(x)}-${Math.round(y)}-${Math.round(l)}`, corps = `M8 44Q60 ${h.toFixed(1)} 112 44Q60 94 8 44Z`;
  return (
    <G x={x} y={y} e={l / 120} rot={rot} op={op}>
      <g transform="translate(-60 -44)">
        {clin < 0.5 ? <path d="M34 21L28 8M60 14L60 1M86 21L92 8" stroke={cils} strokeWidth={6} strokeLinecap="round" fill="none" /> : <path d="M36 63L31 76M60 68L60 82M84 63L89 76" stroke={cils} strokeWidth={6} strokeLinecap="round" fill="none" />}
        <clipPath id={id}><path d={corps} /></clipPath>
        <path d={corps} fill={C.blink} />
        <g clipPath={`url(#${id})`}><circle cx={60 + (regard[0] ?? 0) * 12} cy={44 + (regard[1] ?? 0) * 9} r={18} fill={C.nuit} /><circle cx={67.5 + (regard[0] ?? 0) * 12} cy={36.5 + (regard[1] ?? 0) * 9} r={5.5} fill={C.lampe} /></g>
        <path d={corps} fill="none" stroke={C.nuit} strokeWidth={6} strokeLinejoin="round" />
      </g>
    </G>
  );
}

const PIECE = "M23.41 15.62Q23.65 18.97 24.91 21.29Q26.58 21.03 28.3 19.06Q26.58 21.03 26.56 22.73Q28.63 23.68 31.71 23.46Q28.63 23.68 26.71 24.91Q26.97 26.58 28.94 28.3Q26.97 26.58 25.27 26.56Q24.41 29.83 24.68 33.72Q24.41 29.83 23.09 26.71Q21.42 26.97 19.7 28.94Q21.42 26.97 21.44 25.27Q19.37 24.32 16.29 24.54Q19.37 24.32 21.29 23.09Q21.03 21.42 19.06 19.7Q21.03 21.42 22.73 21.44Q23.65 18.97 23.41 15.62Z";
/** Une pièce. `tour` la fait pivoter sur elle-même (en tours). */
export function Piece({ x = 0, y = 0, taille = 44, tour = 0, rot = 0, op = 1 }: { x?: number; y?: number; taille?: number; tour?: number; rot?: number; op?: number }) {
  const ex = Math.cos(tour * 2 * Math.PI);
  return (
    <G x={x} y={y} e={taille / 48} rot={rot} op={op}>
      <g transform={`scale(${(Math.max(0.12, Math.abs(ex)) * (ex < 0 ? -1 : 1)).toFixed(3)} 1) translate(-24 -24)`}>
        <circle cx="24" cy="24" r="20" fill={C.argent} stroke={C.nuit} strokeWidth="4" /><circle cx="24" cy="24" r="13.2" fill="none" stroke={C.argentFonce} strokeWidth="2.4" /><path d={PIECE} fill={C.argentFonce} />
      </g>
    </G>
  );
}

const POINTS: Record<number, readonly (readonly [number, number])[]> = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[28, 28], [50, 50], [72, 72]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]], 6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]] };
export function De({ x = 0, y = 0, taille = 100, valeur, rot = 0, op = 1, ecrase = 1 }: { x?: number; y?: number; taille?: number; valeur: number; rot?: number; op?: number; ecrase?: number }) {
  return (
    <G x={x} y={y} e={taille / 100} rot={rot} op={op} ex={1 / Math.sqrt(ecrase)} ey={ecrase}>
      <rect x={-44} y={-44} width={88} height={88} rx={20} fill={C.lampe} stroke={C.nuit} strokeWidth={6} />
      {POINTS[valeur]!.map(([a, b], i) => <circle key={i} cx={a - 50} cy={b - 50} r={8.5} fill={C.nuit} />)}
    </G>
  );
}
/** Dé lancé à `a` : il roule `duree` secondes en changeant de face, puis montre `valeur`. */
export function lancer(t: number, a: number, duree: number, valeur: number, graine = 0): { valeur: number; rot: number } {
  if (t >= a + duree) return { valeur, rot: 0 };
  const q = borne((t - a) / duree), k = Math.floor(18 * COURBES.sortie(q));
  let v = 1 + Math.floor(alea(k, graine) * 6);
  if (v === valeur && q > 0.8) v = 1 + (v % 6);
  return { valeur: v, rot: (1 - COURBES.sortie(q)) * -760 };
}

// ---------- Plateau ----------
/** Une case du jeu vue de biais, posée en (x, y), de rayon `r`. `gain` : le nombre gravé dessus. `retourne` : 0 à 1, pour la retourner. */
export function Case({ type, x = 0, y = 0, r = 60, gain, retourne = 1, enfonce = 0, op = 1, plat = 0.62, rot = 0 }: { type: TypeCase; x?: number; y?: number; r?: number; gain?: string; retourne?: number; enfonce?: number; op?: number; plat?: number; rot?: number }) {
  const f = FORMES_CASE[type], e = r / 11, fond = RESOUDRE(f.fond), ey = plat * Math.max(0.05, Math.abs(Math.cos((1 - retourne) * Math.PI)));
  return (
    <G x={x} y={y + enfonce} op={op} rot={rot}>
      <G y={r * 0.2 * (1 - enfonce / 40)} e={e} ey={ey}><path d={f.d} fill={C.nuit} stroke={C.nuit} strokeWidth={1.6} strokeLinejoin="round" /></G>
      <G e={e} ey={ey}>
        <path d={f.d} fill={fond} stroke={C.nuit} strokeWidth={1.4} strokeLinejoin="round" />
        {gain ? <T taille={8.4} y={3.1} couleur={C.nuit}>{gain}</T> : <SymboleCase type={type} />}
      </G>
    </G>
  );
}
export function RESOUDRE(v: string): string {
  let s = v;
  for (let i = 0; i < 5 && s.includes("var("); i++) s = s.replace(/var\((--[\w-]+)(?:,\s*([^()]*))?\)/g, (_, n, r) => { const x = JETONS[n] ?? r; if (!x) throw new Error(`couleur inconnue : ${n}`); return x; });
  return s;
}

// ---------- Décors ----------
/** Le fond du film : son sol pâle, uni. `n` : des étoiles, pour une scène de nuit seulement. */
export function Ciel({ t = 0, fond = SOL.pale, graine = 1, n = 0, glisse = 0, bas = 540 }: { t?: number; fond?: string; graine?: number; n?: number; glisse?: number; bas?: number }) {
  return (
    <>
      <rect width={L} height={H} fill={fond} />
      {Array.from({ length: n }, (_, i) => {
        const p = 0.4 + alea(i, graine + 2) * 0.6, x = (((alea(i, graine) * (L + 80) - glisse * p) % (L + 80)) + L + 80) % (L + 80) - 40;
        return <circle key={i} cx={x.toFixed(1)} cy={(alea(i, graine + 1) * bas).toFixed(1)} r={(2 + p * 4).toFixed(2)} fill={C.papier} opacity={(0.3 + 0.25 * p + 0.2 * Math.sin(t * (0.7 + p) + i)).toFixed(2)} />;
      })}
    </>
  );
}
/** La colline du jeu, d’un seul aplat, pour poser les personnages : elle respire à peine. `y` : hauteur du sommet. */
export const Colline = ({ t = 0, y = 560, fond = SOL.vif, courbe = 74 }: { t?: number; y?: number; fond?: string; courbe?: number }) => <path d={`M-20 ${y + courbe}Q${(L / 2 + 60 * Math.sin(t * 0.5)).toFixed(1)} ${(y - courbe + 6 * Math.sin(t * 0.8)).toFixed(1)} ${L + 20} ${y + courbe}V${H + 20}H-20Z`} fill={fond} />;

// ---------- Écrans ----------
/** Un téléphone, centré en (x, y). Contenu : repère de 390 × 844, comme les captures. */
export function Telephone({ x = 0, y = 0, h = 600, rot = 0, op = 1, couleur = C.pomme, ecran, children, id }: { x?: number; y?: number; h?: number; rot?: number; op?: number; couleur?: string; ecran?: string; children?: ReactNode; id: string }) {
  return (
    <G x={x} y={y} e={h / 884} rot={rot} op={op}>
      <rect x={-223} y={-460} width={446} height={908} rx={66} fill={couleur} stroke={C.nuit} strokeWidth={8} />
      <rect x={-207} y={-444} width={414} height={876} rx={54} fill={C.nuit} />
      <clipPath id={`tel-${id}`}><rect width={390} height={844} rx={42} /></clipPath>
      <G x={-195} y={-428}>
        <g clipPath={`url(#tel-${id})`}><rect width={390} height={844} fill={C.papier} />{ecran && <Image nom={`ecrans/${ecran}.webp`} l={390} h={844} />}{children}</g>
      </G>
    </G>
  );
}
/** La télé, centrée en (x, y), de largeur `l`, le haut en arc. Contenu : repère de 1280 × 720. */
export function Tele({ x = 0, y = 0, l = 800, rot = 0, op = 1, pied = true, fond = SOL.pale, children, id }: { x?: number; y?: number; l?: number; rot?: number; op?: number; pied?: boolean; fond?: string; children?: ReactNode; id: string }) {
  return (
    <G x={x} y={y} e={l / 1360} rot={rot} op={op}>
      {pied && <path d="M-250 372L-330 470M250 372L330 470" stroke={C.nuit} strokeWidth={40} strokeLinecap="round" />}
      <path d={paupiere(1360, 816, 74, 60)} transform="translate(-680 -412)" fill={C.nuit} />
      <clipPath id={`tv-${id}`}><path d={paupiere(1280, 720, 62, 26)} /></clipPath>
      <G x={-640} y={-364}><g clipPath={`url(#tv-${id})`}><rect width={1280} height={720} fill={fond} />{children}</g></G>
    </G>
  );
}
/** Une main, le bout de l’index en (x, y). `appui` : 0 levée, 1 posée. */
export function Main({ x, y, appui = 0, couleur = C.pomme, e = 1, rot = -14, op = 1, miroir = false }: { x: number; y: number; appui?: number; couleur?: string; e?: number; rot?: number; op?: number; miroir?: boolean }) {
  return (
    <G x={x} y={y + (1 - appui) * 26} e={e * (1 + 0.07 * (1 - appui))} ex={miroir ? -1 : 1} rot={miroir ? -rot : rot} op={op}>
      <g stroke={C.nuit} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round">
        <path d="M2 226H98V322H2Z" fill={couleur} />
        <path d="M-22 20A22 22 0 0 1 22 20V96A19 19 0 0 1 58 98A18 18 0 0 1 92 108A16 16 0 0 1 122 122V170C122 214 96 242 54 242H26C-2 242-20 228-34 204L-72 146C-82 128-62 110-46 124L-22 148Z" fill={C.lampe} />
        <path d="M22 96V130M58 100V132M92 110V134" fill="none" strokeWidth={6} />
      </g>
    </G>
  );
}
/** L’onde d’un doigt qui touche à l’instant `a`. */
export function Onde({ t, a, x, y, r = 70, couleur = C.encre }: { t: number; a: number; x: number; y: number; r?: number; couleur?: string }) {
  const q = av(t, a, 0.45);
  return t < a || q >= 1 ? null : <circle cx={x} cy={y} r={(r * (0.3 + 0.7 * q)).toFixed(1)} fill="none" stroke={couleur} strokeWidth={(12 * (1 - q)).toFixed(1)} opacity={(1 - q * q).toFixed(2)} />;
}

// ---------- Effets ----------
/** Éclats qui partent d’un point à l’instant `a`. */
export function Eclats({ t, a, x, y, n = 14, r = 160, couleurs = [C.papier, C.store, C.encre], duree = 0.7, graine = 1, trait = 10 }: { t: number; a: number; x: number; y: number; n?: number; r?: number; couleurs?: readonly string[]; duree?: number; graine?: number; trait?: number }) {
  const q = borne((t - a) / duree);
  if (t < a || q >= 1) return null;
  return <>{Array.from({ length: n }, (_, i) => { const g = ((i + alea(i, graine) * 0.7) / n) * 2 * Math.PI, d = r * (0.6 + 0.4 * alea(i, graine + 5)), c = COURBES.sortie(q), f = COURBES.sortie(borne(q * 1.5 - 0.5)); return <path key={i} d={`M${(x + Math.cos(g) * d * c).toFixed(1)} ${(y + Math.sin(g) * d * c).toFixed(1)}L${(x + Math.cos(g) * d * mele(0.25, 1, f)).toFixed(1)} ${(y + Math.sin(g) * d * mele(0.25, 1, f)).toFixed(1)}`} stroke={couleurs[i % couleurs.length]} strokeWidth={trait} strokeLinecap="round" />; })}</>;
}
/** Pluie de papiers, à partir de `a`. */
export function Confettis({ t, a, n = 70, graine = 4, duree = 3, l = L, x0 = 0 }: { t: number; a: number; n?: number; graine?: number; duree?: number; l?: number; x0?: number }) {
  if (t < a || t > a + duree + 1.5) return null;
  const teintes = [C.lagon, C.pomme, C.rose, C.store, C.papier, C.bleue, C.lilas];
  return <>{Array.from({ length: n }, (_, i) => { const u = t - a - alea(i, graine) * duree * 0.5; if (u < 0) return null; const y = -30 + u * (260 + alea(i, graine + 1) * 220), x = x0 + alea(i, graine + 2) * l + Math.sin(u * 3 + i) * 26; return y > H + 30 ? null : <rect key={i} x={-9} y={-6} width={18} height={12} rx={2} fill={teintes[i % 7]} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(u * 260 * (alea(i, graine + 3) - 0.5) * 2 + i * 40).toFixed(0)}) scale(1 ${Math.cos(u * 6 + i).toFixed(2)})`} />; })}</>;
}
/** « +4 » et sa pièce, qui montent depuis (x, y). `signe` décide de la couleur : une perte est rouge. */
export function Gain({ t, a, x, y, texte, taille = 64, tenue = 1, piece = true }: { t: number; a: number; x: number; y: number; texte: string; taille?: number; tenue?: number; piece?: boolean }) {
  if (t < a || t > a + tenue + 0.4) return null;
  const e = ressort(t, a), perte = texte.startsWith("−"), l = largeur(texte, taille), op = 1 - av(t, a + tenue, 0.35, "lin"), dy = av(t, a, 0.9) * (perte ? 26 : -46);
  return <G x={x} y={y + dy} e={e} op={op}><T taille={taille} x={piece ? -taille * 0.46 : 0} couleur={perte ? C.perte : C.encre}>{texte}</T>{piece && <Piece x={l / 2 + taille * 0.14} y={-taille * 0.35} taille={taille * 0.86} />}</G>;
}
/** Pièces qui volent de A vers B l’une après l’autre. */
export function Vol({ t, a, de, vers: b, n = 6, ecart = 0.07, duree = 0.55, taille = 44, fleche = 130, graine = 2 }: { t: number; a: number; de: readonly [number, number]; vers: readonly [number, number]; n?: number; ecart?: number; duree?: number; taille?: number; fleche?: number; graine?: number }) {
  return <>{Array.from({ length: n }, (_, i) => { const q = (t - a - i * ecart) / duree; if (q < 0 || q > 1) return null; const e = COURBES.douce(q), k = (alea(i, graine) - 0.5) * 60; return <Piece key={i} x={mele(de[0], b[0], e) + Math.sin(q * Math.PI) * k} y={mele(de[1], b[1], e) - Math.sin(q * Math.PI) * (fleche + k)} taille={taille} tour={q * 1.5 + i * 0.2} />; })}</>;
}

// ---------- Ouverture, titre, fermeture ----------
/** Deux paupières à la couleur vive du film, celle du bas un ton plus sombre. `ouvert` : 0 fermé, 1 grand ouvert. */
export function Paupieres({ ouvert, fond = SOL.vif }: { ouvert: number; fond?: string }) {
  if (ouvert >= 0.999) return null;
  const y = 360 * (1 - ouvert), c = 230 * Math.sin(Math.PI * borne(ouvert));
  return (
    <>
      <path d={`M-10 ${H + 10}H${L + 10}V${(H - y).toFixed(1)}Q${L / 2} ${(H - y + c * 1.6).toFixed(1)} -10 ${(H - y).toFixed(1)}Z`} fill={melange(fond, C.encre, 0.16)} />
      <path d={`M-10-10H${L + 10}V${y.toFixed(1)}Q${L / 2} ${(y - c * 1.6).toFixed(1)} -10 ${y.toFixed(1)}Z`} fill={fond} />
    </>
  );
}
/** Le nom du jeu : il tombe lettre à lettre au début, tient `tenue` secondes, puis file vers le haut. */
export function Titre({ t, children, y = 150, taille = 92, a = 0.25, tenue = 2.3, max = 1100, couleur = C.encre, x = L / 2 }: { t: number; children: string; y?: number; taille?: number; a?: number; tenue?: number; max?: number; couleur?: string; x?: number }) {
  const b = a + tenue;
  if (t < a || t > b + 0.5) return null;
  return <T x={x} y={y} taille={taille} max={max} couleur={couleur} lettre={(i) => { const d = a + i * 0.028, s = av(t, b + i * 0.012, 0.3, "recul"); return { e: ressort(t, d, 7, 1.9), y: -s * (y + 130), rot: (1 - av(t, d, 0.4)) * (i % 2 ? 24 : -24) + flotte(t, i, 1.4) * 1.2 }; }}>{children}</T>;
}
export { fenetre };

/** Un clin d’œil entre deux plans : fermé pile à `a`. Changer de plan à cet instant. */
export function Clin({ t, a, fond }: { t: number; a: number; fond?: string }) {
  const o = t < a ? 1 - av(t, a - 0.2, 0.2, "entree") : av(t, a + 0.05, 0.28, "sortie");
  return t < a - 0.2 || t > a + 0.34 ? null : <Paupieres ouvert={o} fond={fond} />;
}
/** La ligne d’un joueur au classement : une barre à sa couleur, ronde au bout, ses pièces et ses Blinks. (x, y) : bord gauche, milieu. */
export function Bourse({ x, y, n, taille = 54, couleur = C.papier, blinks, op = 1, e = 1 }: { x: number; y: number; n: number; taille?: number; couleur?: string; blinks?: number; op?: number; e?: number }) {
  const t = String(Math.round(n)), l = Math.max(largeur("00", taille), largeur(t, taille)) + taille * (blinks === undefined ? 2.1 : 4.6), h = taille * 1.5;
  return (
    <G x={x} y={y} op={op} e={e}>
      <path d={`M20 ${-h / 2}H${l - h / 2}A${h / 2} ${h / 2} 0 0 1 ${l - h / 2} ${h / 2}H20Q0 ${h / 2} 0 ${h / 2 - 20}V${20 - h / 2}Q0 ${-h / 2} 20 ${-h / 2}Z`} fill={couleur} />
      <Piece x={h * 0.5} y={0} taille={taille * 0.95} /><T x={h * 0.95} y={taille * 0.36} taille={taille} ancre="g">{t}</T>
      {blinks !== undefined && <><Blink x={l - taille * 2.05} l={taille * 1.15} /><T x={l - taille * 0.55} y={taille * 0.36} taille={taille} ancre="d">{blinks}</T></>}
    </G>
  );
}
