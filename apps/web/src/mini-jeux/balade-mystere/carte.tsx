"use client";

// Carte du monde du mini-jeu « Balade ministère » : contours des pays (world-atlas, données Natural Earth du domaine
// public) en projection Natural Earth. Un seul canevas de 1000 × 520 unités ; le zoom est une transformation du groupe.
// Le téléphone s’en sert pour poser l’épingle, la télé pour révéler le lieu et les épingles de chacun.

import { geoNaturalEarth1, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import monde from "world-atlas/countries-110m.json";
import type { PositionBalade } from "@blink/shared";
import { PIONS_SVG } from "../../da/svg.generated";

export const LARGEUR_CARTE = 1000;
export const HAUTEUR_CARTE = 520;

const topologie = monde as unknown as Topology<{ countries: GeometryCollection }>;
const pays = feature(topologie, topologie.objects.countries);

/** Projection commune, ajustée une fois au canevas (sphère entière visible). */
export const projection: GeoProjection = geoNaturalEarth1().fitExtent(
  [
    [4, 4],
    [LARGEUR_CARTE - 4, HAUTEUR_CARTE - 4],
  ],
  { type: "Sphere" },
);

const chemin = geoPath(projection);
/** Contour de la sphère (océan) et des pays, calculés une seule fois. */
export const CHEMIN_SPHERE = chemin({ type: "Sphere" }) ?? "";
export const CHEMIN_PAYS = chemin(pays) ?? "";

/** Position → point du canevas, ou null si la projection ne sait pas la placer. */
export function projeter(p: PositionBalade): [number, number] | null {
  const xy = projection([p.lon, p.lat]);
  return xy ? [xy[0], xy[1]] : null;
}

/** Point du canevas → position, ou null hors de la sphère. */
export function deprojeter(x: number, y: number): PositionBalade | null {
  const ll = projection.invert?.([x, y]);
  if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) return null;
  // La projection inverse renvoie des points hors de la sphère : on les refuse en reprojetant.
  const retour = projection(ll);
  if (!retour || Math.hypot(retour[0] - x, retour[1] - y) > 1) return null;
  return { lat: Math.max(-90, Math.min(90, ll[1])), lon: Math.max(-180, Math.min(180, ll[0])) };
}

export interface Vue2D {
  /** Facteur de zoom (1 = monde entier). */
  k: number;
  /** Translation appliquée après le zoom, en unités du canevas. */
  x: number;
  y: number;
}

export const VUE_MONDE: Vue2D = { k: 1, x: 0, y: 0 };

/**
 * Garde la carte dans le cadre : pas de bord vide au-delà du monde. `hauteur` est la hauteur du cadre en unités du
 * canevas (plus grande que la carte sur un téléphone en portrait : le zoom minimal remplit alors la hauteur).
 */
export function bornerVue(v: Vue2D, hauteur = HAUTEUR_CARTE): Vue2D {
  const kMin = Math.max(1, hauteur / HAUTEUR_CARTE);
  const k = Math.max(kMin, Math.min(kMin * 16, v.k));
  const minX = LARGEUR_CARTE - LARGEUR_CARTE * k;
  const minY = hauteur - HAUTEUR_CARTE * k;
  return { k, x: Math.max(minX, Math.min(0, v.x)), y: Math.max(minY, Math.min(0, v.y)) };
}

/** Zoom de facteur `f` autour du point (cx, cy) du cadre. */
export function zoomerAutour(v: Vue2D, f: number, cx: number, cy: number, hauteur = HAUTEUR_CARTE): Vue2D {
  const kMin = Math.max(1, hauteur / HAUTEUR_CARTE);
  const k = Math.max(kMin, Math.min(kMin * 16, v.k * f));
  const r = k / v.k;
  return bornerVue({ k, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }, hauteur);
}

/** Vue de départ d’un cadre de hauteur donnée : la carte remplit la hauteur, centrée sur le méridien de Greenwich. */
export function vueDepart(hauteur = HAUTEUR_CARTE): Vue2D {
  const k = Math.max(1, hauteur / HAUTEUR_CARTE);
  return bornerVue({ k, x: LARGEUR_CARTE / 2 - (LARGEUR_CARTE / 2) * k, y: 0 }, hauteur);
}

/** Vue qui cadre tous les points donnés, avec une marge, sans dépasser `kMax`. */
export function vuePour(points: [number, number][], kMax = 6, marge = 70): Vue2D {
  if (points.length === 0) return VUE_MONDE;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs) - marge;
  const x1 = Math.max(...xs) + marge;
  const y0 = Math.min(...ys) - marge;
  const y1 = Math.max(...ys) + marge;
  const k = Math.max(1, Math.min(kMax, LARGEUR_CARTE / (x1 - x0), HAUTEUR_CARTE / (y1 - y0)));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return bornerVue({ k, x: LARGEUR_CARTE / 2 - cx * k, y: HAUTEUR_CARTE / 2 - cy * k });
}

/** Fond de carte : océan et pays. À placer dans le groupe zoomé. */
export function FondCarte({ trait }: { trait: number }) {
  return (
    <>
      <path d={CHEMIN_SPHERE} className="bm-ocean" />
      <path d={CHEMIN_PAYS} className="bm-pays" strokeWidth={trait} />
    </>
  );
}

/** Épingle : une goutte dont la pointe touche le point. `echelle` compense le zoom pour garder la même taille. */
export function Epingle({ x, y, couleur, echelle, taille = 22 }: { x: number; y: number; couleur: string; echelle: number; taille?: number }) {
  const s = (taille / 22) * echelle;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 C -3 -8 -11 -12 -11 -21 A 11 11 0 1 1 11 -21 C 11 -12 3 -8 0 0 Z" fill={couleur} stroke="var(--c-nuit)" strokeWidth={2.5} />
      <circle cx={0} cy={-21} r={4} fill="var(--c-nuit)" />
    </g>
  );
}

/**
 * Repère du vrai lieu : un drapeau planté (mât nuit, fanion clair), pied sur le point. Forme distincte des pions et
 * des épingles ; jamais d’étoile à cinq branches (DESIGN.md, § 9).
 */
export function Drapeau({ x, y, echelle, taille = 34 }: { x: number; y: number; echelle: number; taille?: number }) {
  const s = (taille / 34) * echelle;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={7} ry={3} fill="var(--c-nuit)" />
      <line x1={0} y1={0} x2={0} y2={-34} stroke="var(--c-nuit)" strokeWidth={6} strokeLinecap="round" />
      <line x1={0} y1={0} x2={0} y2={-34} stroke="var(--c-lampe)" strokeWidth={2} strokeLinecap="round" />
      <path d="M1 -33 L26 -26 L1 -18 Z" fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth={3} strokeLinejoin="round" />
    </g>
  );
}

/**
 * Épingle d’un joueur sur la carte de révélation : son astre, à sa couleur, au bout d’une courte tige. La forme et
 * la couleur ensemble disent à qui elle est, comme le pion de la liste à côté.
 */
export function PionCarte({ x, y, astre, couleur, echelle, taille = 40 }: { x: number; y: number; astre: string; couleur: string; echelle: number; taille?: number }) { // biblio-ok: dessiné dans le SVG de la carte, à l’échelle du zoom
  const s = (taille / 120) * echelle;
  const tige = 10 * echelle;
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y - tige} stroke="var(--c-nuit)" strokeWidth={3 * echelle} strokeLinecap="round" />
      <circle cx={x} cy={y} r={3 * echelle} fill="var(--c-nuit)" />
      <g
        transform={`translate(${x - 60 * s} ${y - tige - 120 * s}) scale(${s})`}
        style={{ color: `var(--j-${couleur})` }}
        dangerouslySetInnerHTML={{ __html: PIONS_SVG[astre] ?? "" }}
      />
    </g>
  );
}
