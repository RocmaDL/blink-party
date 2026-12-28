// Ce que la case Chaos laisse derrière elle dans l’enchaînement des tours : un tour sauté (prison), un tour de plus.
import { dureeMs } from "@blink/shared";
import type { Partie } from "./partie.js";
import { attendreTele } from "./synchro-tele.js";
import type { JoueurEtat } from "./types.js";

/**
 * Début du tour d’un joueur en prison : la table l’apprend, puis `suite` passe au suivant. Faux s’il joue normalement. La
 * prison s’arrête là : le tour d’après se joue toujours.
 */
export function sauterPrisonnier(p: Partie, j: JoueurEtat, suite: () => void): boolean {
  if (!j.chaos?.prison) return false;
  j.chaos = { ...j.chaos, prison: false };
  j.tour.saute = true;
  p.s.paris = null;
  const evt = p.evenement({ type: "message", texte: `${j.pseudo} est en prison et passe son tour.` });
  attendreTele(p, [evt], dureeMs("annonce_joueur"), suite);
  return true;
}

/** Fin d’un tour : vrai si le joueur en a gagné un de plus, qui commence tout de suite. */
export function rejouerTour(p: Partie, j: JoueurEtat): boolean {
  if (!j.tour.rejouera || j.chaos?.rejoue || !p.estActif(j)) return false;
  j.tour.rejouera = false;
  j.chaos = { ...j.chaos, rejoue: true };
  p.aller("tour_joueur");
  return true;
}

/** On passe à quelqu’un d’autre : plus personne n’est dans son tour de plus. */
export function finirTourDePlus(p: Partie): void {
  for (const j of p.s.joueurs) if (j.chaos?.rejoue) j.chaos = { ...j.chaos, rejoue: false };
}

/** Début de partie : rien ne reste de la partie d’avant. */
export function oublierChaos(p: Partie): void {
  for (const j of p.s.joueurs) delete j.chaos;
}
