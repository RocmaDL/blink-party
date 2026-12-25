// Le Crépuscule : pendant le dernier quart de la partie, et au moins ses deux derniers tours, cases bleues, cases rouges, péages et duels comptent double.
import { dureeMs } from "@blink/shared";
import { presenterNotionSiNouvelle } from "./notions.js";
import type { Partie } from "./partie.js";
import { attendreTele } from "./synchro-tele.js";

/** Premier tour du Crépuscule : les ⌈tours × part⌉ derniers, `tours_min` au moins. */
export function premierTourDuSoir(p: Partie): number {
  const { part, tours_min } = p.reglages.attractions.crepuscule;
  return Math.max(1, p.s.toursTotal - Math.max(tours_min, Math.ceil(p.s.toursTotal * part)) + 1);
}

export function crepusculeActif(p: Partie): boolean {
  return p.reglages.attractions.actif && p.s.toursTotal > 0 && p.s.tour >= premierTourDuSoir(p);
}

/** Facteur appliqué aux montants qui doublent le soir, 1 sinon. */
export function facteurDuSoir(p: Partie): number {
  return crepusculeActif(p) ? p.reglages.attractions.crepuscule.facteur : 1;
}

/** Annonce le Crépuscule à son premier tour, puis passe à la suite. Une reprise au même tour l’annonce de nouveau. */
export function annoncerCrepuscule(p: Partie, suite: () => void): void {
  if (!crepusculeActif(p) || p.s.tour !== premierTourDuSoir(p)) {
    suite();
    return;
  }
  const evt = p.evenement({ type: "crepuscule", toursRestants: p.s.toursTotal - p.s.tour + 1 });
  presenterNotionSiNouvelle(p, "crepuscule");
  p.signaler();
  attendreTele(p, [evt], dureeMs("crepuscule"), suite);
}
