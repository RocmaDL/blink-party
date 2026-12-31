// Le Crépuscule : à partir de la dernière nouveauté du plateau (`final` : les deux derniers tours, le dernier seulement dans une partie de six), cases bleues, cases
// rouges, péages et duels comptent double.
import { dureeMs, tourNouveaute } from "@blink/shared";
import { presenterNotion } from "./notions.js";
import type { Partie } from "./partie.js";
import { attendreTele } from "./synchro-tele.js";

/** Premier tour du Crépuscule : l’ouverture de la nouveauté `final`. */
export function premierTourDuSoir(p: Partie): number {
  return Math.max(1, tourNouveaute("final", p.s.toursTotal, p.graphe.plateau));
}

export function crepusculeActif(p: Partie, tour = p.s.tour): boolean {
  return p.reglages.attractions.actif && p.s.toursTotal > 0 && tour >= premierTourDuSoir(p);
}

/** Facteur appliqué aux montants qui doublent le soir, 1 sinon. */
export function facteurDuSoir(p: Partie, tour = p.s.tour): number {
  return crepusculeActif(p, tour) ? p.reglages.attractions.crepuscule.facteur : 1;
}

/** Annonce le Crépuscule à son premier tour, puis passe à la suite. Une reprise au même tour l’annonce de nouveau. */
export function annoncerCrepuscule(p: Partie, suite: () => void): void {
  if (!crepusculeActif(p) || p.s.tour !== premierTourDuSoir(p)) {
    suite();
    return;
  }
  const evt = p.evenement({ type: "crepuscule", toursRestants: p.s.toursTotal - p.s.tour + 1 });
  if (!p.reglages.evolution.actif) presenterNotion(p, "crepuscule"); // sinon l’annonce de la nouveauté vient de le dire
  p.signaler();
  attendreTele(p, [evt], dureeMs("crepuscule"), suite);
}
