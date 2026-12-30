"use client";

// La carte du monde de « Balade ministère », au téléphone (à pincer, glisser, toucher) comme à la télé (cadrée toute seule).
// Un canevas porte la carte (dessin.ts). Pendant un geste, l’image déjà dessinée se déplace et s’agrandit d’un bloc, sans rien
// recalculer ; elle se refait au propre dès que le geste se calme. Les épingles sont en SVG par-dessus : elles gardent leur taille.

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import type { PositionBalade } from "@blink/shared";
import type { Regard } from "../../da";
import { PIONS_SVG } from "../../da/svg.generated";
import { borner, cadrer, kEntiere, kPleine, versEcran, type CadreCarte, type PointCarte, type VueCarte } from "../../lib/gestes-carte";
import { useGestesCarte, type CommandesCarte } from "../../lib/use-gestes-carte";
import { chargerDetail, dessinerCarte, lirePalette, oublierLargeurs, type Palette } from "./dessin";
import type { Boite } from "./etiquettes";
import { deprojeter, HAUTEUR_CARTE, LARGEUR_CARTE, projeter } from "./projection";

/** Zoom maximal : un écran de téléphone montre alors 500 km, la taille d’une région. */
const K_MAX = 32;
/** Image encore bonne pendant un geste tant que le zoom n’a pas trop changé depuis son dessin. */
const ETIRE_MAX = 2.4;
const TASSE_MAX = 0.45;
/** Un geste calmé depuis ce temps : on redessine au propre. La molette envoie des rafales de petits crans. */
const REPOS_MS = 90;

export type Vise = (cadre: CadreCarte) => VueCarte;
interface Vue {
  vue: VueCarte;
  cadre: CadreCarte;
}

/** Toute la hauteur occupée, l’Europe et l’Afrique au milieu : le départ d’un téléphone tenu droit. */
export const VUE_DEPART: Vise = (c) => {
  const k = Math.min(c.kMax, kPleine(c));
  const centre = projeter({ lat: 20, lon: 15 });
  return borner({ k, x: c.largeur / 2 - centre.x * k, y: c.hauteur / 2 - centre.y * k }, c);
};
export const VUE_MONDE: Vise = (c) => borner({ k: kEntiere(c), x: 0, y: 0 }, c);
/** Ces lieux et rien de plus ; un lieu seul garde assez de carte autour pour le situer. */
export const vueSur = (lieux: readonly PositionBalade[], marge: number, kPlafond: number): Vise => (c) => cadrer(lieux.map(projeter), c, marge, kPlafond);

/** Place d’un lieu dans le cadre, en pixels. */
const placeDans = (vue: VueCarte) => (p: PositionBalade): PointCarte => versEcran(vue, projeter(p));

export interface PropsCarteMonde {
  /** Ce que la carte montre, pour qui ne la voit pas. Absent : simple décor. */
  etiquette?: string;
  depart: Vise;
  /** Taille des plus petits noms, en pixels. `null` : fond nu, sans noms ni relief. */
  texte: number | null;
  /** On la déplace, la pince et la touche. */
  tactile?: boolean;
  surAppui?: (p: PositionBalade) => void;
  surDouble?: () => void;
  surGeste?: (genre: "zoom" | "glissement") => void;
  /** Épingles et drapeau, en SVG ; `ou` rend la place d’un lieu dans le cadre, en pixels. */
  surcouche?: (ou: (p: PositionBalade) => PointCarte, cadre: CadreCarte) => ReactNode;
  /** Ce que la surcouche cache : aucun nom n’est écrit dessous. */
  obstacles?: (ou: (p: PositionBalade) => PointCarte, cadre: CadreCarte) => Boite[];
  commandes?: Ref<CommandesCarte>;
}

export function CarteMonde({ etiquette, depart, texte, tactile = false, surAppui, surDouble, surGeste, surcouche, obstacles, commandes }: PropsCarteMonde) {
  const cadre = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const palette = useRef<Palette | null>(null);
  /** La vue que montre l’image en place, et celle qu’on demande. */
  const dessinee = useRef<{ vue: VueCarte; cadre: CadreCarte; marge: number; brouillon: boolean; noms: boolean } | null>(null);
  const voulue = useRef<Vue | null>(null);
  const repos = useRef<ReturnType<typeof setTimeout> | null>(null);
  const montrer = useRef<((v: Vue) => void) | null>(null);
  const caches = useRef(obstacles);
  useEffect(() => {
    caches.current = obstacles;
  });
  /** La télé n’écrit les noms qu’une fois la carte arrivée : étirés par le plongeon, ils sortent du cadre et se lisent mal. */
  const lancee = useRef(false);

  /** `brouillon` : en plein geste, un point par pixel de page suffit ; quatre fois moins à peindre qu’au propre. */
  const dessiner = useCallback((brouillon = false) => {
    const el = toile.current;
    const v = voulue.current;
    const ctx = el?.getContext("2d");
    if (!el || !v || !ctx) return;
    palette.current ??= lirePalette(el);
    const { largeur, hauteur } = v.cadre;
    const marge = tactile ? Math.round(Math.max(largeur, hauteur) * 0.22) : 0;
    const dpr = brouillon ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const [l, h] = [Math.round((largeur + 2 * marge) * dpr), Math.round((hauteur + 2 * marge) * dpr)];
    if (el.width !== l || el.height !== h) {
      el.width = l;
      el.height = h;
      Object.assign(el.style, { width: `${largeur + 2 * marge}px`, height: `${hauteur + 2 * marge}px`, left: `${-marge}px`, top: `${-marge}px`, transformOrigin: `${marge}px ${marge}px` });
    }
    const noms = tactile || (lancee.current && !brouillon);
    dessinerCarte(ctx, palette.current, { vue: v.vue, largeur, hauteur, marge, dpr, texte, noms, obstacles: caches.current?.(placeDans(v.vue), v.cadre) });
    el.style.transform = "none";
    dessinee.current = { ...v, marge, brouillon, noms };
  }, [tactile, texte]);

  const surVue = useCallback((vue: VueCarte, c: CadreCarte, calme: boolean) => {
    voulue.current = { vue, cadre: c };
    if (repos.current) clearTimeout(repos.current);
    const d = dessinee.current;
    const s = d ? vue.k / d.vue.k : 0;
    const [x, y] = d ? [vue.x - d.vue.x * s, vue.y - d.vue.y * s] : [0, 0];
    // L’image couvre-t-elle encore tout ce que le cadre montre du monde ?
    const couvre = d !== null
      && x - d.marge * s <= Math.max(0, vue.x) + 1
      && y - d.marge * s <= Math.max(0, vue.y) + 1
      && x + (d.cadre.largeur + d.marge) * s >= Math.min(c.largeur, vue.x + c.carteL * vue.k) - 1
      && y + (d.cadre.hauteur + d.marge) * s >= Math.min(c.hauteur, vue.y + c.carteH * vue.k) - 1;
    if (!d || d.cadre.largeur !== c.largeur || d.cadre.hauteur !== c.hauteur || !couvre || s > ETIRE_MAX || s < TASSE_MAX) dessiner(!calme);
    else if (toile.current) {
      toile.current.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      if (calme && (d.brouillon || !d.noms || s !== 1 || x !== 0 || y !== 0)) repos.current = setTimeout(dessiner, REPOS_MS);
    }
    // Les épingles dans la même image que la carte, sinon elles traînent derrière le doigt.
    flushSync(() => montrer.current?.({ vue, cadre: c }));
  }, [dessiner]);

  const gestes = useGestesCarte(cadre, {
    carteL: LARGEUR_CARTE,
    carteH: HAUTEUR_CARTE,
    limites: (c) => ({ kMin: kEntiere({ ...c, carteL: LARGEUR_CARTE, carteH: HAUTEUR_CARTE }), kMax: K_MAX }),
    depart,
    surVue,
    surAppui: (p) => {
      const lieu = deprojeter(p);
      if (lieu) surAppui?.(lieu);
    },
    surDouble,
    surGeste,
  });
  useImperativeHandle(commandes, () => ({
    zoomer: gestes.zoomer,
    aller: (cible, dureeMs) => {
      lancee.current = true;
      gestes.aller(cible, dureeMs);
    },
  }), [gestes]);

  // Noms, relief et contours fins arrivent après coup, les polices aussi : la carte se refait à chaque fois.
  useEffect(() => {
    let la = true;
    if (texte !== null) void chargerDetail().then(() => la && dessiner());
    void document.fonts?.ready.then(() => {
      if (!la) return;
      oublierLargeurs();
      dessiner();
    });
    return () => {
      la = false;
      if (repos.current) clearTimeout(repos.current);
    };
  }, [texte, dessiner]);

  return (
    <div ref={cadre} className={tactile ? "bm-carte bm-carte--tactile" : "bm-carte"} {...(etiquette ? { role: "img", "aria-label": etiquette } : { "aria-hidden": true })}>
      <canvas ref={toile} className="bm-carte__toile" />
      {surcouche && <Surcouche dessin={surcouche} montrer={montrer} />}
    </div>
  );
}

/** Seul morceau que React redessine pendant un geste : quelques épingles. */
function Surcouche({ dessin, montrer }: { dessin: NonNullable<PropsCarteMonde["surcouche"]>; montrer: Ref<(v: Vue) => void> }) {
  const [v, setV] = useState<Vue | null>(null);
  useImperativeHandle(montrer, () => setV, []);
  if (!v) return null;
  return (
    <svg className="bm-carte__surcouche" width="100%" height="100%" aria-hidden="true">
      {dessin(placeDans(v.vue), v.cadre)}
    </svg>
  );
}

// ---------- Ce qu’on plante sur la carte (tailles en pixels de l’écran) ----------

/** Une épingle seule, en goutte : à la télé, au-dessus de qui a posé la sienne. */
export function Epingle({ couleur }: { couleur: string }) {
  return (
    <>
      <path d="M0 0 C -3 -8 -11 -12 -11 -21 A 11 11 0 1 1 11 -21 C 11 -12 3 -8 0 0 Z" fill={couleur} stroke="var(--c-nuit)" strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={0} cy={-21} r={4} fill="var(--c-nuit)" />
    </>
  );
}

/**
 * Repère du vrai lieu : un drapeau planté, fanion à l’encre cerné de blanc, pied sur le point. Forme distincte des pions et des
 * épingles ; jamais d’étoile à cinq branches (DESIGN.md, § 9). `delai` : quand il sort de terre, en millisecondes.
 */
export function Drapeau({ x, y, taille, delai = 0 }: PointCarte & { taille: number; delai?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${taille / 34})`}>
      <g className="bm-drapeau" style={{ animationDelay: `${delai}ms` }}>
        <path d="M0 0 V-34 L27 -26 L0 -17" fill="var(--papier)" stroke="var(--papier)" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M0 0 V-34 L27 -26 L0 -17" fill="var(--c-nuit)" stroke="var(--c-nuit)" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  );
}

/** Le milieu de la tête d’une épingle au-dessus de son pied, en tailles de tête. */
export const HAUTEUR_TETE = 0.8;
const SUR_PLACE = { x: 0, y: 0 };

/**
 * L’épingle d’un joueur : son astre, à sa couleur, au bout d’une tige. La forme et la couleur ensemble disent à qui elle est.
 * `ecart` : la tête se décale pour ne pas couvrir sa voisine. `delai` : quand elle tombe du ciel ; absent, elle suit le doigt.
 */
export function PionCarte({ x, y, ecart = SUR_PLACE, astre, couleur, taille, regard, delai }: PointCarte & { ecart?: PointCarte; astre: string; couleur: string; taille: number; regard: Regard; delai?: number }) { // biblio-ok: dessiné dans le SVG de la carte
  const [cx, cy] = [x + ecart.x, y + ecart.y - HAUTEUR_TETE * taille];
  return (
    <g className={delai === undefined ? "bm-chute bm-chute--doigt" : "bm-chute"} style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${delai ?? 0}ms` }}>
      <line x1={x} y1={y} x2={cx} y2={cy + taille * 0.2} stroke="var(--c-nuit)" strokeWidth={taille * 0.13} strokeLinecap="round" />
      <line x1={x} y1={y} x2={cx} y2={cy + taille * 0.2} stroke={`var(--j-${couleur})`} strokeWidth={taille * 0.05} strokeLinecap="round" />
      <circle cx={x} cy={y} r={taille * 0.09} fill={`var(--j-${couleur})`} stroke="var(--c-nuit)" strokeWidth={taille * 0.045} />
      <g
        className={`pions-vivants regard--${regard}`} // biblio-ok: les yeux du pion, dans le SVG de la carte
        transform={`translate(${cx - taille / 2} ${cy - taille / 2}) scale(${taille / 120})`}
        style={{ color: `var(--j-${couleur})`, "--d": `${(delai ?? 0) % 4000}ms` } as CSSProperties}
        dangerouslySetInnerHTML={{ __html: PIONS_SVG[astre] ?? "" }}
      />
    </g>
  );
}
