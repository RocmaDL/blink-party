// Choix de la route (étape 4), déplacement simultané (étape 5).
import type { IdCase } from "@blink/shared";
import { navetteOuverteAuTour } from "@blink/shared";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat, RouteCandidate } from "./types.js";

function libelleRoute(p: Partie, chemin: IdCase[]): string {
  const arrivee = chemin[chemin.length - 1] ?? "?";
  const navette = chemin.map((c) => p.graphe.navetteDeCase(c)).find((n) => n !== null);
  const base = navette ? `Navette ${navette} jusqu’à ${arrivee}` : `Anneau jusqu’à ${arrivee}`;
  return chemin.includes(p.s.caseBlink) ? `${base} (passe par le Blink)` : base;
}

/** Routes possibles de chaque joueur selon sa valeur de dé finale (navettes fermées exclues). */
export function calculerRoutes(p: Partie): void {
  const ouverte = navetteOuverteAuTour(p.s.tour);
  for (const j of p.actifs()) {
    j.tour.routes = [];
    j.tour.routeChoisie = null;
    if (!j.position || j.tour.deFinal === null) continue;
    const m = j.tour.modif;
    const ouvertes = m.cleNavette ? new Set([1, 2, 3]) : new Set([ouverte]);
    const brutes = p.graphe.routes(j.position, j.tour.deFinal, m.demiTour ? "arriere" : "avant", ouvertes);
    const vues = new Set<IdCase>();
    const routes: RouteCandidate[] = [];
    for (const chemin of brutes) {
      const arrivee = chemin[chemin.length - 1];
      if (!arrivee || vues.has(arrivee)) continue; // une route est identifiée par sa case d’arrivée
      vues.add(arrivee);
      routes.push({ arrivee, chemin, libelle: libelleRoute(p, chemin) });
    }
    j.tour.routes = routes;
    if (routes.length === 1) j.tour.routeChoisie = (routes[0] as RouteCandidate).arrivee;
  }
}

export function aUnChoixDeRoute(j: JoueurEtat): boolean {
  return j.tour.routes.length > 1;
}

/**
 * Route par défaut : celle qui passe par le Blink si le joueur peut l’acheter, sinon celle qui finit au plus près
 * du Blink, sinon la plus courte en cases de navette.
 */
export function routeParDefaut(p: Partie, j: JoueurEtat): IdCase {
  const routes = j.tour.routes;
  const premiere = routes[0];
  if (!premiere) return j.position ?? "";
  const blink = p.s.caseBlink;
  const casesNavette = (r: RouteCandidate): number => r.chemin.filter((c) => p.graphe.navetteDeCase(c) !== null).length;
  if (j.pieces >= p.s.prixBlink) {
    const via = routes.find((r) => r.chemin.includes(blink));
    if (via) return via.arrivee;
  }
  const classees = [...routes].sort(
    (a, b) => p.graphe.distance(a.arrivee, blink) - p.graphe.distance(b.arrivee, blink) || casesNavette(a) - casesNavette(b),
  );
  return (classees[0] ?? premiere).arrivee;
}

export function choisirRoute(p: Partie, j: JoueurEtat, direction: IdCase): void {
  if (p.s.phase !== "route") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de choisir ta route.");
  if (!aUnChoixDeRoute(j)) throw new ErreurJeu("pas_de_choix", "Tu n’as pas de route à choisir ce tour-ci.");
  if (!j.tour.routes.some((r) => r.arrivee === direction)) throw new ErreurJeu("route_invalide", "Cette route n’existe pas.");
  j.tour.routeChoisie = direction;
  p.signaler();
  verifierFermetureRoute(p);
}

export function verifierFermetureRoute(p: Partie): void {
  if (p.s.phase !== "route") return;
  const concernes = p.actifs().filter((j) => aUnChoixDeRoute(j) && (j.connecte || j.estBot));
  if (concernes.every((j) => j.tour.routeChoisie !== null)) {
    p.annulerMinuteurs();
    finRoute(p);
  }
}

export function finRoute(p: Partie): void {
  for (const j of p.actifs()) {
    if (aUnChoixDeRoute(j) && j.tour.routeChoisie === null) j.tour.routeChoisie = routeParDefaut(p, j);
  }
  p.aller("deplacement");
}

/** Tous les pions bougent en même temps. L’état reflète tout de suite l’arrivée ; les événements racontent le trajet. */
export function deplacerPions(p: Partie): number {
  let plusLong = 0;
  for (const j of p.actifs()) {
    const depart = j.position;
    if (!depart) continue;
    const route = j.tour.routes.find((r) => r.arrivee === j.tour.routeChoisie);
    const chemin = route?.chemin ?? [];
    plusLong = Math.max(plusLong, chemin.length);
    const passeParLeBlink = depart === p.s.caseBlink || chemin.includes(p.s.caseBlink);
    // Seules les pièces possédées au début du déplacement comptent.
    j.tour.acheteurBlink = passeParLeBlink && j.pieces >= p.s.prixBlink;
    // Une entrée sur une navette = une navette empruntée.
    let precedente: IdCase = depart;
    for (const c of chemin) {
      if (p.graphe.navetteDeCase(c) !== null && p.graphe.navetteDeCase(precedente) === null) j.stats.navettes += 1;
      precedente = c;
    }
    j.position = chemin[chemin.length - 1] ?? depart;
    j.tour.adeplace = true;
    p.evenement({ type: "deplacement", joueurId: j.id, chemin: [depart, ...chemin] });
  }
  return plusLong;
}
