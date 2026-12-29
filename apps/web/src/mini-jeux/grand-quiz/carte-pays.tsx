// Grand quiz : la carte du monde de la question « Carte ». Le pays en couleur vive, cadré sur sa région : assez près pour le voir,
// assez loin pour reconnaître ses voisins. Projection azimutale équivalente centrée sur le pays, en SVG (rendu aussi sans navigateur).

import { useMemo } from "react";
import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoCircle, geoDistance, geoPath } from "d3-geo";
import type { Feature, Geometry, Polygon } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import monde from "world-atlas/countries-110m.json";

const LARGEUR = 800;
const HAUTEUR = 600;
/** Rayon du cadre, en degrés : jamais moins (les petits pays gardent leurs voisins), jamais plus (Russie, Canada). */
const CADRE_MIN = 12;
const CADRE_MAX = 75;
/** En dessous de ce rayon (degrés), le pays est entouré d’un anneau : sinon il se perd dans ses frontières. */
const PETIT = 2.5;

type Pays = Feature<Geometry, { name: string }>;
let pays: Pays[] | null = null;
const lesPays = (): Pays[] => {
  const topo = monde as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  return (pays ??= feature(topo, topo.objects.countries).features);
};

const degres = (rad: number) => (rad * 180) / Math.PI;

/** Le plus grand morceau du pays : la France se cadre sur l’Hexagone, pas entre Paris et Cayenne. */
function principal(g: Geometry): Polygon | null {
  const morceaux: Polygon[] = g.type === "Polygon" ? [g] : g.type === "MultiPolygon" ? g.coordinates.map((coordinates) => ({ type: "Polygon", coordinates })) : [];
  return morceaux.sort((a, b) => geoArea(b) - geoArea(a))[0] ?? null;
}

function dessiner(numerique: string) {
  const cible = lesPays().find((p) => p.id === numerique);
  const corps = cible && principal(cible.geometry);
  if (!cible || !corps) return null;
  const centre = geoCentroid(corps);
  const rayon = degres(Math.max(...(corps.coordinates[0] ?? []).map((p) => geoDistance(centre, p as [number, number]))));
  const cadre = Math.min(CADRE_MAX, Math.max(CADRE_MIN, Math.min(rayon * 3, rayon + 15)));
  const projection = geoAzimuthalEqualArea()
    .rotate([-centre[0], -centre[1]])
    .clipAngle(Math.min(179, cadre * 2.4))
    .fitExtent([[0, 0], [LARGEUR, HAUTEUR]], geoCircle().center(centre).radius(cadre)());
  const chemin = geoPath(projection);
  const point = projection(centre);
  return {
    terres: lesPays().flatMap((p) => (p === cible ? [] : [chemin(p) ?? ""])).join(""),
    pays: chemin(cible) ?? "",
    mer: chemin({ type: "Sphere" }) ?? "",
    anneau: rayon < PETIT && point ? { x: point[0], y: point[1], r: Math.max(36, (HAUTEUR / 2) * (rayon / cadre) * 1.6) } : null,
  };
}

export function CartePays({ numerique }: { numerique: string }) {
  const carte = useMemo(() => dessiner(numerique), [numerique]);
  return (
    <svg className="gq-carte" viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} role="img" aria-label={"Carte du monde\u00a0: le pays à trouver est en couleur"}>
      {carte && (
        <>
          <path className="gq-carte__mer" d={carte.mer} />
          <path className="gq-carte__terres" d={carte.terres} />
          <path className="gq-carte__pays" d={carte.pays} />
          {carte.anneau && <circle className="gq-carte__anneau" cx={carte.anneau.x} cy={carte.anneau.y} r={carte.anneau.r} />}
        </>
      )}
    </svg>
  );
}
