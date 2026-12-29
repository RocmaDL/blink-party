// La carte à plat : projection Natural Earth, posée une fois pour toutes sur un canevas de 1000 × 520 unités. Tout le reste
// (dessin, épingles, étiquettes) compte dans ces unités ; le zoom est l’affaire de lib/gestes-carte.ts.
// La même projection sert à outils/balade-carte/fabriquer.mjs : la changer ici oblige à refaire les données.

import { geoNaturalEarth1 } from "d3-geo";
import type { PositionBalade } from "@blink/shared";
import type { PointCarte } from "../../lib/gestes-carte";

export const LARGEUR_CARTE = 1000;
export const HAUTEUR_CARTE = 520;

export const projection = geoNaturalEarth1().fitExtent([[4, 4], [LARGEUR_CARTE - 4, HAUTEUR_CARTE - 4]], { type: "Sphere" });

export function projeter(p: PositionBalade): PointCarte {
  const [x, y] = projection([p.lon, p.lat]) ?? [LARGEUR_CARTE / 2, HAUTEUR_CARTE / 2];
  return { x, y };
}

/** Point du canevas → position, ou `null` hors du globe (les coins, au-delà des bords arrondis). */
export function deprojeter({ x, y }: PointCarte): PositionBalade | null {
  const ll = projection.invert?.([x, y]);
  if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) return null;
  // La projection inverse rend aussi des positions pour les coins : reprojetées, elles tombent ailleurs.
  const retour = projection(ll);
  if (!retour || Math.hypot(retour[0] - x, retour[1] - y) > 1) return null;
  return { lat: Math.max(-90, Math.min(90, ll[1])), lon: Math.max(-180, Math.min(180, ll[0])) };
}
