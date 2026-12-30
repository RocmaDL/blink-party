// La carte de la balade : mêmes frontières et même projection que l’app (world-atlas, Natural Earth, canevas de 1000 × 520).
import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import type { ReactNode } from "react";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import large from "world-atlas/countries-110m.json";
import fin from "world-atlas/countries-50m.json";
import { projection, projeter } from "../../../apps/web/src/mini-jeux/balade-mystere/projection";
import { C, SOL } from "./dessins";

const pays = (t: unknown) => feature(t as Topology, (t as Topology).objects["countries"]!) as unknown as GeoPermissibleObjects;
const net = (d: string | null) => (d ?? "").replace(/\d+\.\d+/g, (n) => (+n).toFixed(2));
/** La fenêtre détaillée : l’Europe et le tour de la Méditerranée. */
const VUE: [[number, number], [number, number]] = [[395, 40], [660, 215]];
const MONDE = net(geoPath(projection)(pays(large)));
const EUROPE = net(geoPath(geoNaturalEarth1().scale(projection.scale()).translate(projection.translate()).clipExtent(VUE))(pays(fin)));

export interface Vue { x: number; y: number; k: number }
/** Une position sur l’écran de la carte, pour une vue centrée en (x, y) du canevas et agrandie k fois. */
export function surCarte(lat: number, lon: number, v: Vue, l: number, h: number): [number, number] { const p = projeter({ lat, lon }); return [l / 2 + (p.x - v.x) * v.k, h / 2 + (p.y - v.y) * v.k]; }
export const centre = (lat: number, lon: number, k: number): Vue => ({ ...projeter({ lat, lon }), k });
export function Carte({ l, h, vue: v, id, rayon = 20, children }: { l: number; h: number; vue: Vue; id: string; rayon?: number; children?: ReactNode }) {
  const detail = v.k > 2.6 && v.x - l / 2 / v.k > VUE[0][0] && v.x + l / 2 / v.k < VUE[1][0] && v.y - h / 2 / v.k > VUE[0][1] && v.y + h / 2 / v.k < VUE[1][1];
  return (
    <>
      <clipPath id={`carte-${id}`}><rect width={l} height={h} rx={rayon} /></clipPath>
      <g clipPath={`url(#carte-${id})`}>
        <rect width={l} height={h} fill={SOL.vif} />
        <g transform={`translate(${(l / 2 - v.x * v.k).toFixed(2)} ${(h / 2 - v.y * v.k).toFixed(2)}) scale(${v.k.toFixed(4)})`} strokeLinejoin="round">
          <path d={detail ? EUROPE : MONDE} fill="none" stroke={SOL.pale} strokeWidth={9 / v.k} /><path d={detail ? EUROPE : MONDE} fill={C.papier} stroke={C.brume} strokeWidth={(detail ? 2 : 1.2) / v.k} />
        </g>
        {children}
      </g>
    </>
  );
}
