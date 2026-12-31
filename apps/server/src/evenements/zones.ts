// Où un événement peut se passer : quartiers, cases d’arrivée possibles pendant le tour, distances.
import type { IdCase, QuartierPlateau } from "@blink/shared";
import type { GraphePlateau } from "../moteur/plateau.js";
import type { ContexteEvenement } from "./contrat.js";

const AU_QUARTIER: Record<QuartierPlateau, string> = {
  potager: "au Potager",
  observatoire: "à l’Observatoire",
  port: "au Port",
  verger: "au Verger",
  clairiere: "à la Clairière",
  grue: "au quai de la Grue",
  lanternes: "au quai des Lanternes",
  caisses: "au quai aux Caisses",
  jetee: "sur la Jetée",
};

/** « au Port », « à l’Observatoire ». */
export function auQuartier(q: QuartierPlateau | undefined): string {
  return q ? AU_QUARTIER[q] : "sur le plateau";
}

export function quartierDe(graphe: GraphePlateau, id: IdCase | null): QuartierPlateau | null {
  return graphe.plateau.cases.find((c) => c.id === id)?.quartier ?? null;
}

/** Cases où l’on peut s’arrêter dans ce quartier (la place de départ n’en fait pas partie). */
export function casesDuQuartier(graphe: GraphePlateau, q: QuartierPlateau): IdCase[] {
  return graphe.plateau.cases.filter((c) => c.quartier === q && c.type !== "depart").map((c) => c.id);
}

export function quartiers(graphe: GraphePlateau): QuartierPlateau[] {
  return [...new Set(graphe.plateau.cases.flatMap((c) => (c.quartier ? [c.quartier] : [])))];
}

/** Quartiers où ce pion peut finir le tour qui commence, tous dés et toutes routes ouvertes confondus. */
export function quartiersAtteignables(ctx: ContexteEvenement, position: IdCase): Set<QuartierPlateau> {
  const vus = new Set<QuartierPlateau>();
  const graphe = ctx.api.plateau;
  for (let de = 1; de <= ctx.api.reglages.des.faces; de++) {
    for (const chemin of graphe.routes(position, de, "avant", ctx.ouvertes, ctx.cote)) {
      const q = quartierDe(graphe, chemin[chemin.length - 1] ?? null);
      if (q) vus.add(q);
    }
  }
  return vus;
}

export function positions(ctx: ContexteEvenement): IdCase[] {
  return ctx.api.actifs().flatMap((j) => (j.position ? [j.position] : []));
}
