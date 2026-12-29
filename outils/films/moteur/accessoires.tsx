// Les objets des mini-jeux, tirés des dessins du jeu (apps/web/src/mini-jeux) ou redessinés à l’identique quand le jeu les fait en HTML.
import type { ReactNode } from "react";
import type { ChoixPomme, ProjectileRoulette } from "@blink/shared";
import { Bombe as BombeJeu, Trefle } from "../../../apps/web/src/mini-jeux/ca-va-sauter/bombe";
import { DessinCanon, DessinProjectile, Eclaboussure } from "../../../apps/web/src/mini-jeux/roulette-a-tartes/dessins";
import { DessinChoix, DessinCloche, DessinCoffre } from "../../../apps/web/src/mini-jeux/tout-pour-ma-pomme/dessins";
import { C, G, Image, Jeu, T } from "./dessins";
import { alea, av, borne, COURBES, mele } from "./temps";

type P = { x?: number; y?: number; taille: number; rot?: number; op?: number; ex?: number; ey?: number };
export type Palier = "calme" | "inquiet" | "alerte" | "panique";
export { Trefle };

/** La bombe du jeu et ses lettres. `angle` : vers qui elle regarde, 0 en haut. `rouge` : 0 à 1, elle s’échauffe. */
export function Bombe({ angle = 180, palier = "calme", lettres, taille, rouge = 0, t = 0, ...pose }: P & { angle?: number | null; palier?: Palier; lettres?: string; rouge?: number; t?: number }) {
  const e = taille / 420;
  return (
    <G {...pose} e={e}>
      <g className={`bombe-${Math.round(rouge * 100)}-${Math.round(Math.sin(t * 13) * 80)}`}><svg x={-210} y={-210} width={420} height={420}><BombeJeu angle={angle} palier={palier} /></svg></g>
      {lettres && <T y={122} taille={104} couleur={C.nuit}>{lettres}</T>}
    </G>
  );
}
export const Tarte = ({ quoi = "tarte", ...p }: P & { quoi?: ProjectileRoulette }) => <Jeu {...p}><DessinProjectile quoi={quoi} /></Jeu>;
export const Canon = (p: P) => <Jeu {...p}><DessinCanon /></Jeu>;
export const Creme = ({ tartes, ...p }: P & { tartes: number }) => <Jeu {...p}><Eclaboussure tartes={tartes} /></Jeu>;
export const Coffre = (p: P) => <Jeu {...p}><DessinCoffre /></Jeu>;
export const Cloche = (p: P) => <Jeu {...p}><DessinCloche /></Jeu>;
export const Choix = ({ quoi, ...p }: P & { quoi: ChoixPomme }) => <Jeu {...p}><DessinChoix quoi={quoi} /></Jeu>;

/** Une pièce en chocolat, frappée d’une pomme. */
export function Chocolat({ x = 0, y = 0, taille = 40, rot = 0, tour = 0, op = 1 }: { x?: number; y?: number; taille?: number; rot?: number; tour?: number; op?: number }) {
  return (
    <G x={x} y={y} e={taille / 32} rot={rot} ex={Math.max(0.14, Math.abs(Math.cos(tour * 2 * Math.PI)))} op={op}>
      <circle r={14} fill={C.ambre} stroke={C.nuit} strokeWidth={3.5} />
      <path d="M0-5C-4-9-13-8-13 1C-13 9-7 13 0 12C7 13 13 9 13 1C13-8 4-9 0-5ZM0-5Q0-11-4-14" transform="scale(0.58) translate(0 2)" fill={C.terre} stroke={C.terre} strokeWidth={4} strokeLinecap="round" />
    </G>
  );
}
/** L’épingle de la carte, sa pointe en (x, y). */
export function Epingle({ x = 0, y = 0, taille = 80, couleur = C.pomme, rot = 0, ey = 1, op = 1 }: { x?: number; y?: number; taille?: number; couleur?: string; rot?: number; ey?: number; op?: number }) {
  return (
    <G x={x} y={y} e={taille / 34} rot={rot} ey={ey} op={op}>
      <path d="M0 0C-3-8-11-12-11-21A11 11 0 1 1 11-21C11-12 3-8 0 0Z" fill={couleur} stroke={C.nuit} strokeWidth={2.5} strokeLinejoin="round" />
      <circle cy={-21} r={4.4} fill={C.lampe} stroke={C.nuit} strokeWidth={2} />
    </G>
  );
}
export const COEUR = "M12 20.5 4.2 12.9a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1Z";
export const VIE = "M12 21C5 15.6 2 12.2 2 8.2A5.2 5.2 0 0 1 12 6.4A5.2 5.2 0 0 1 22 8.2C22 12.2 19 15.6 12 21Z";
export function Coeur({ x = 0, y = 0, taille = 40, couleur = C.store, rot = 0, op = 1, vide = false }: { x?: number; y?: number; taille?: number; couleur?: string; rot?: number; op?: number; vide?: boolean }) {
  return <G x={x} y={y} e={taille / 24} rot={rot} op={op}><path d={VIE} transform="translate(-12 -12)" fill={vide ? C.nuit : couleur} stroke={vide ? C.trait : C.nuit} strokeWidth={2.4} strokeLinejoin="round" /></G>;
}
/** Le crayon de « Trait pour trait », sa mine en (x, y). */
export function Crayon({ x, y, taille = 120, couleur = C.store, rot = 35 }: { x: number; y: number; taille?: number; couleur?: string; rot?: number }) {
  return (
    <G x={x} y={y} e={taille / 100} rot={rot}>
      <g stroke={C.nuit} strokeWidth={5} strokeLinejoin="round">
        <path d="M-14-34 0 0 14-34" fill={C.lampe} /><path d="M-5.500-13 0 0 5.500-13Z" fill={couleur} />
        <path d="M-14-34Q-7-28 0-34 7-28 14-34V-112H-14Z" fill={couleur} /><path d="M-14-112H14V-126Q14-134 0-134-14-134-14-126Z" fill={C.argent} />
        <path d="M0-38V-108" stroke={C.lampe} opacity={0.5} />
      </g>
    </G>
  );
}

// ---------- Le bocal de « Compte juste » (compte-juste/bocal.tsx, en SVG) ----------
export interface Forme { largeur: number; hauteur: number; coin: number; col: number }
export const GRAND: Forme = { largeur: 900, hauteur: 630, coin: 120, col: 330 };
function corps({ largeur: l, hauteur: h, coin, col }: Forme): string {
  const [c, k] = [l / 2, col - 12];
  return `M${c - k} 40V70C${c - k} 104 6 92 6 166V${h - coin}C6 ${h - coin * 0.35} ${coin * 0.4} ${h - 6} ${coin} ${h - 6}H${l - coin}C${l - coin * 0.4} ${h - 6} ${l - 6} ${h - coin * 0.35} ${l - 6} ${h - coin}V166C${l - 6} 92 ${c + k} 104 ${c + k} 70V40Z`;
}
/** Le bocal, posé sur (x, y). `toile` : 0 ouvert, 1 couvert. */
export function Bocal({ x = 0, y = 0, e = 1, rot = 0, forme: f = GRAND, toile = 0, children, id = "b", dessus }: { x?: number; y?: number; e?: number; rot?: number; forme?: Forme; toile?: number; children?: ReactNode; id?: string; dessus?: ReactNode }) {
  const { largeur: l, hauteur: h, col, coin } = f, c = l / 2;
  const bord = `M${c - col} 34A${col} 26 0 0 0 ${c + col} 34`;
  const [gauche, droite, bas] = [-16, l + 16, h + 4], pas = (droite - gauche) / 8, n = 11;
  const contour = `M${c - col - 2} 48A${col} 26 0 0 0 ${c + col + 2} 48C${c + col + 6} 104 ${droite} 88 ${droite} 172V${bas - 12}${`q${-pas / 2} 26 ${-pas} 0`.repeat(8)}V172C${gauche} 88 ${c - col - 6} 104 ${c - col - 2} 48Z`;
  const enHaut = (i: number) => c - col - 4 + ((2 * col + 8) * i) / n, enBas = (i: number) => gauche - 4 + ((droite - gauche + 8) * i) / n;
  const bande = (a: number, b: number) => `M${enHaut(a)} 40C${enHaut(a)} 116 ${enBas(a)} 96 ${enBas(a)} 186V${bas + 30}H${enBas(b)}V186C${enBas(b)} 96 ${enHaut(b)} 116 ${enHaut(b)} 40Z`;
  const bourrelet = `M${c - col - 6} 62A${col + 4} 26 0 0 0 ${c + col + 6} 62`;
  return (
    <G x={x} y={y} e={e} rot={rot}>
      <g transform={`translate(${-c} ${-h})`}>
        <ellipse cx={c - 34} cy={h - 4} rx={c + 26} ry="30" fill={C.nuit} opacity="0.42" />
        <path d={corps(f)} fill={C.outremer} fillOpacity="0.86" stroke={C.nuit} strokeWidth="18" strokeLinejoin="round" />
        <path d={corps(f)} fill="none" stroke={C.brume} strokeWidth="7" strokeLinejoin="round" />
        <ellipse cx={c} cy="34" rx={col} ry="26" fill={C.nuit} stroke={C.nuit} strokeWidth="26" />
        <ellipse cx={c} cy="34" rx={col} ry="26" fill={C.rue} stroke={C.brume} strokeWidth="13" />
        {children}
        <path d={bord} fill="none" stroke={C.nuit} strokeWidth="28" strokeLinecap="round" />
        <path d={bord} fill="none" stroke={C.argent} strokeWidth="14" strokeLinecap="round" />
        <g fill="none" stroke={C.lampe} strokeLinecap="round">
          <path d={`M${l - 26} 176V${h - coin - 70}`} strokeWidth="13" opacity="0.8" /><path d={`M${l - 26} ${h - coin - 34}v14`} strokeWidth="13" opacity="0.8" /><path d={`M24 200V${h - coin - 20}`} strokeWidth="7" opacity="0.35" />
        </g>
        {toile > 0.01 && (
          <>
            <clipPath id={`${id}-h`}><rect x={-60} y={20} width={l + 120} height={(h + 40) * toile} /></clipPath>
            <clipPath id={`${id}-t`}><path d={contour} /></clipPath>
            <g clipPath={`url(#${id}-h)`}>
              <path d={contour} fill={C.lampe} stroke={C.nuit} strokeWidth="18" strokeLinejoin="round" />
              <g clipPath={`url(#${id}-t)`}>
                {Array.from({ length: n }, (_, i) => i % 2 === 0 && <path key={i} d={bande(i, i + 1)} fill={C.boutique} />)}
                <path d={bande(0, 2.6)} fill={C.nuit} opacity="0.3" />
                {Array.from({ length: n - 1 }, (_, i) => <path key={i} d={bande(i + 1, i + 1.16)} fill={C.nuit} opacity="0.22" />)}
              </g>
              {toile < 0.98 && <path d={`M${gauche} ${20 + (h + 40) * toile}H${droite}`} stroke={C.nuit} strokeWidth={16} />}
            </g>
          </>
        )}
        <path d={bourrelet} fill="none" stroke={C.nuit} strokeWidth="38" strokeLinecap="round" />
        <path d={bourrelet} fill="none" stroke={C.store} strokeWidth="22" strokeLinecap="round" />
        {dessus}
      </g>
    </G>
  );
}
/** Des places dans le bocal, comme dans le jeu : chaque pièce s’arrête sur le fond ou sur les autres. (x depuis le milieu, y depuis le fond) */
export function entasser(n: number, f: Forme, graine: number, taille: number): { x: number; y: number }[] {
  const demi = f.largeur / 2 - 34, coin = f.coin - 11, rayon = taille / 2, ecart = taille * 0.92, places: { x: number; y: number }[] = [];
  while (places.length < n) {
    let mieux = { x: 0, y: Infinity };
    for (let k = 0; k < 40; k++) {
      const x = (alea(places.length * 41 + k, graine) * 2 - 1) * (demi - rayon), dx = Math.abs(x) - (demi - coin), arrondi = coin - rayon;
      let y = dx > 0 && arrondi > 0 ? Math.max(rayon, coin - Math.sqrt(Math.max(0, arrondi ** 2 - dx ** 2))) : rayon;
      for (const p of places) { const d = Math.abs(p.x - x); if (d < ecart) y = Math.max(y, p.y + Math.sqrt(ecart ** 2 - d ** 2)); }
      if (y < mieux.y) mieux = { x, y };
    }
    places.push(mieux);
  }
  return places;
}
/** Une pièce du bocal : le rendu 3D du jeu, dans une de ses six poses. */
export const PieceBocal = ({ x, y, taille, pose, rot = 0 }: { x: number; y: number; taille: number; pose: number; rot?: number }) => <G x={x} y={y} rot={rot}><Image nom={`mini-jeux/compte-juste/pieces.webp#${pose % 6}/9`} x={-taille / 2} y={-taille / 2} l={taille} h={taille} /></G>;

/** Jeton rond qui annonce un mini-jeu par son objet. */
export function Jeton({ x = 0, y = 0, r = 90, fond, rot = 0, children, op = 1, e = 1 }: { x?: number; y?: number; r?: number; fond: string; rot?: number; children: ReactNode; op?: number; e?: number }) {
  return <G x={x} y={y} e={e} rot={rot} op={op}><circle cy={9} r={r} fill={C.rue} /><circle r={r} fill={fond} stroke={C.nuit} strokeWidth={8} />{children}</G>;
}
export { alea, av, borne, COURBES, mele };

/** Le canon du jeu, son fût pointé à `angle` degrés (0 : à droite, −90 : en l’air). Il se retourne tout seul vers la gauche. (x, y) : l’essieu. `recul` : 0 à 1. */
export function CanonVise({ x = 0, y = 0, taille, angle, recul = 0, gonfle = 0, pied = 0 }: { x?: number; y?: number; taille: number; angle: number; recul?: number; gonfle?: number; /** hauteur de l’affût, dans le repère du film */ pied?: number }) {
  const a = ((((angle + 180) % 360) + 360) % 360) - 180, gauche = Math.abs(a) > 90, b = gauche ? 180 - a : a, trait = { stroke: C.nuit, strokeWidth: 7, strokeLinejoin: "round" as const };
  return (
    <G x={x} y={y} e={taille / 120} ex={gauche ? -1 : 1}>
      {pied > 0 && <path d={`M-14 0L-34 ${(pied * 120) / taille}H34L14 0Z`} fill={C.braise} {...trait} />}
      <g transform={`rotate(${b.toFixed(2)}) translate(${(-14 * recul).toFixed(2)} 0) translate(-42 -68)`}>
        <G x={50} y={68} ey={1 + gonfle * 0.16}><path d="M-32-20Q-46 0-32 20L38 24V-24Z" fill={C.allee} {...trait} /><path d="M-16-21V21" stroke={C.trait} strokeWidth={6} /></G>
        <rect x={84} y={38} width={17} height={60} rx={7} fill={C.trait} {...trait} /><path d="M99 44Q114 42 111 56Q120 66 110 76Q114 92 99 90Z" fill={C.lampe} {...trait} />
      </g>
      <circle r={22} fill={C.store} {...trait} /><circle r={6} fill={C.lampe} stroke={C.nuit} strokeWidth={4} />
    </G>
  );
}
/** La bouche du canon, dans le repère du film. */
export function bouche(x: number, y: number, taille: number, angle: number): [number, number] { const r = (angle * Math.PI) / 180, d = (72 * taille) / 120; return [x + Math.cos(r) * d, y + Math.sin(r) * d]; }

/** Le même coffre, vidé : le couvercle et l’intérieur recouvrent les pièces. `vide` : 0 plein, 1 vide. */
export const CoffreVide = ({ vide, taille, ...p }: P & { vide: number }) => <G {...p}><Coffre taille={taille} />{vide > 0.02 && <G e={taille / 120} op={vide}><g transform="translate(-60 -60)"><path d="M14 63Q10 20 60 20Q110 20 106 63Z" fill={C.terre} stroke={C.nuit} strokeWidth={7} strokeLinejoin="round" /><path d="M24 64Q22 32 60 32Q98 32 96 64Z" fill={C.rue} /></g></G>}</G>;
