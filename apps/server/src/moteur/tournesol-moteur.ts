// Le Grand Tournesol, au centre de la Clairière : il n’ouvre qu’une des deux sorties. Il change de côté au début de
// chaque tour ; un joueur qui passe peut payer pour le tourner, et il y reste jusqu’à la fin du tour, pour tous.
import { aMecanique, tournesolAuTour, type CoteTournesol, type IdJoueur } from "@blink/shared";
import type { Partie } from "./partie.js";

/** Le plateau a-t-il un Tournesol qui compte ? (faux sur un autre plateau, ou attractions coupées) */
export function tournesolActif(p: Partie): boolean {
  return p.reglages.attractions.actif && aMecanique(p.graphe.plateau, "tournesol");
}

/** Côté ouvert en ce moment, ou null : les deux sorties sont libres. */
export function coteOuvert(p: Partie): CoteTournesol | null {
  return tournesolActif(p) ? p.s.tournesol : null;
}

/** Début d’un tour : le Tournesol prend le côté du tour. L’annonce part même s’il y était déjà, la télé la dit. */
export function tournerAuTour(p: Partie): void {
  p.s.tournesol = tournesolAuTour(p.s.tour);
  if (tournesolActif(p)) p.evenement({ type: "tournesol", vers: p.s.tournesol, joueurId: null });
}

/** Le joueur paie pour ouvrir l’autre sortie. */
export function payerTournesol(p: Partie, joueurId: IdJoueur, vers: CoteTournesol): void {
  p.api.depenser(joueurId, p.reglages.attractions.tournesol.prix, "Grand Tournesol");
  p.s.tournesol = vers;
  p.evenement({ type: "tournesol", vers, joueurId });
}
