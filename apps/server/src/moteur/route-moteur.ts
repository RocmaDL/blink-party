// Embranchements (étape « route ») : le pion s’arrête au carrefour et le joueur choisit la prochaine case.
import type { IdCase } from "@blink/shared";
import { LIBELLE_QUARTIER, navetteOuverteAuTour } from "@blink/shared";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import type { GraphePlateau, Sens } from "./plateau.js";
import { continuerDeplacement } from "./tour-joueur.js";
import type { JoueurEtat, RouteCandidate } from "./types.js";

/** Navettes ouvertes pour ce joueur : celle du tour, ou les trois avec la Clé de navette. */
export function navettesOuvertes(p: Partie, j: JoueurEtat): Set<number> {
  return j.tour.modif.cleNavette ? new Set([1, 2, 3]) : new Set([navetteOuverteAuTour(p.s.tour)]);
}

export function sensDe(j: JoueurEtat): Sens {
  return j.tour.modif.demiTour ? "arriere" : "avant";
}

/**
 * Libellé court d’une route, sans identifiant de case : nature, quartier d’arrivée, nombre de cases, Blink.
 * Exemple : « Détour · vers le Port · 4 cases · passe par le Blink ».
 */
export function libelleChemin(graphe: GraphePlateau, chemin: IdCase[], caseBlink: IdCase): string {
  const navette = chemin.map((c) => graphe.navetteDeCase(c)).find((n) => n !== null);
  const detour = chemin.some((c) => /^B\d/.test(c));
  const nature = navette ? `Navette ${navette}` : detour ? "Détour" : "Route principale";
  const arrivee = graphe.plateau.cases.find((c) => c.id === chemin[chemin.length - 1])?.quartier;
  const parties = [nature];
  if (arrivee) parties.push(`vers ${LIBELLE_QUARTIER[arrivee]}`);
  parties.push(`${chemin.length} case${chemin.length > 1 ? "s" : ""}`);
  if (chemin.includes(caseBlink)) parties.push("passe par le Blink");
  return parties.join(" · ");
}

function libelleRoute(p: Partie, chemin: IdCase[]): string {
  return libelleChemin(p.graphe, chemin, p.s.caseBlink);
}

/**
 * Clé de classement d’une suite de cases (plus petit = meilleur) : celle qui passe par le Blink si le joueur peut
 * l’acheter, sinon celle qui finit au plus près du Blink, sinon la plus courte en cases de navette.
 */
function cleChemin(p: Partie, j: JoueurEtat, chemin: IdCase[]): number[] {
  const blink = p.s.caseBlink;
  const achetable = j.pieces >= p.s.prixBlink && j.tour.reponseBlink === null;
  const casesNavette = chemin.filter((c) => p.graphe.navetteDeCase(c) !== null).length;
  return [achetable && chemin.includes(blink) ? 0 : 1, p.graphe.distance(chemin[chemin.length - 1] ?? "", blink), casesNavette];
}

function comparerCles(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] as number) - (b[i] as number);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Choix possibles à l’embranchement où se trouve le joueur : une entrée par prochaine case, avec la meilleure suite
 * de cases (sur les `pasRestants` à parcourir) qui part de ce choix.
 */
export function calculerChoixRoute(p: Partie, j: JoueurEtat): RouteCandidate[] {
  if (!j.position) return [];
  const restants = p.s.pasRestants ?? 0;
  const sens = sensDe(j);
  const ouvertes = navettesOuvertes(p, j);
  const options = p.graphe.suivantsOuverts(j.position, sens, ouvertes);
  const brutes = p.graphe.routes(j.position, restants, sens, ouvertes);
  const choix: RouteCandidate[] = [];
  for (const suivante of options) {
    const meilleur = brutes.filter((c) => c[0] === suivante).sort((a, b) => comparerCles(cleChemin(p, j, a), cleChemin(p, j, b)))[0];
    if (meilleur) choix.push({ suivante, chemin: meilleur, libelle: libelleRoute(p, meilleur) });
  }
  return choix;
}

/** Prochaine case par défaut parmi les choix en cours (voir `cleChemin`). */
export function routeParDefaut(p: Partie, j: JoueurEtat): IdCase {
  const routes = j.tour.routes;
  const premiere = routes[0];
  if (!premiere) return j.position ?? "";
  const classees = [...routes].sort((a, b) => comparerCles(cleChemin(p, j, a.chemin), cleChemin(p, j, b.chemin)));
  return (classees[0] ?? premiere).suivante;
}

export function choisirRoute(p: Partie, j: JoueurEtat, direction: IdCase): void {
  if (p.s.phase !== "tour_joueur" || p.s.joueurActifId !== j.id) throw new ErreurJeu("pas_ton_tour", "Ce n’est pas ton tour.");
  if (p.s.etape !== "route") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de choisir ta route.");
  if (!j.tour.routes.some((r) => r.suivante === direction)) throw new ErreurJeu("route_invalide", "Cette route n’existe pas.");
  j.tour.routeChoisie = direction;
  j.tour.routes = [];
  p.signaler();
  continuerDeplacement(p);
}
