// Achat du Blink en passant (tour par tour) et réapparition du Blink : le Blink change de place tout de suite
// après l’achat (plus « à la fin du tour »).
import type { IdCase } from "@blink/shared";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

/** Le joueur actif peut se voir proposer le Blink maintenant : assez de pièces et pas déjà proposé ce tour. */
export function peutAcheterBlink(p: Partie, j: JoueurEtat): boolean {
  return j.tour.reponseBlink === null && j.pieces >= p.s.prixBlink;
}

/** Débite et donne le Blink, puis le déplace immédiatement. Sans assez de pièces, c’est un refus. */
export function acheterBlink(p: Partie, j: JoueurEtat): void {
  const prix = p.s.prixBlink;
  if (j.pieces < prix) {
    j.tour.reponseBlink = false;
    return;
  }
  j.pieces -= prix;
  j.blinks += 1;
  j.stats.piecesDepensees += prix;
  j.stats.blinksAchetes += 1;
  j.tour.reponseBlink = true;
  p.s.blinkAchete = true;
  p.evenement({ type: "blink_achete", joueurId: j.id, prix });
  p.evenement({ type: "pieces", joueurId: j.id, delta: -prix, raison: "Blink" });
  replacerBlink(p, j);
}

/** Réponse du joueur actif à la proposition du Blink (étape « blink »). */
export function validerReponseBlink(p: Partie, j: JoueurEtat): void {
  if (p.s.phase !== "tour_joueur" || p.s.joueurActifId !== j.id || p.s.etape !== "blink") {
    throw new ErreurJeu("hors_phase", "Ce n’est pas le moment d’acheter le Blink.");
  }
  if (j.tour.reponseBlink !== null) throw new ErreurJeu("deja_repondu", "Tu as déjà répondu.");
}

/**
 * Réapparition du Blink : sur l’emplacement qui minimise la distance moyenne aux autres joueurs (ceux qui n’ont
 * pas acheté), avec un peu de bruit (game-design/05-plateaux.md). `acheteur` est exclu du calcul.
 */
export function replacerBlink(p: Partie, acheteur?: JoueurEtat): void {
  if (!p.s.blinkAchete && !p.s.blinkEnvole) return;
  let restants = p.actifs().filter((j) => j.id !== acheteur?.id && j.position);
  if (restants.length === 0) restants = p.actifs().filter((j) => j.position);
  const candidats = p.graphe.emplacementsBlink.filter((c) => c !== p.s.caseBlink);
  const distanceMoyenne = (c: IdCase): number =>
    restants.length === 0 ? 0 : restants.reduce((somme, j) => somme + p.graphe.distance(j.position as IdCase, c), 0) / restants.length;
  const bruit = p.reglages.blink.bruit;
  const classes = p
    .rng.melanger(candidats)
    .map((c) => ({ c, d: distanceMoyenne(c) + p.rng.suivant() * bruit }))
    .sort((a, b) => a.d - b.d);
  const parmi = Math.max(1, Math.min(p.reglages.blink.parmi, classes.length));
  const choisi = classes[Math.floor(p.rng.suivant() * parmi)]?.c;
  if (!choisi) return;
  const ancienne = p.s.caseBlink;
  p.s.caseBlink = choisi;
  p.evenement({ type: "blink_deplace", de: ancienne, vers: choisi });
  p.s.blinkAchete = false;
  p.s.blinkEnvole = false;
}
