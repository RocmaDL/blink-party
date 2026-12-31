// Achat du Blink en passant (tour par tour) et réapparition du Blink : le Blink change de place tout de suite
// après l’achat (plus « à la fin du tour »).
import type { IdCase, QuartierPlateau } from "@blink/shared";
import { quartierDe } from "../evenements/zones.js";
import { remiseBlink } from "./evenements-effets.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

/** Décision de Rocma : personne ne dépasse 4 Blinks, acheté ou volé. Seuls les Blinks filants, à la fin, passent au-dessus. */
export const BLINKS_MAX = 4;

/**
 * Prix plein du prochain Blink : il monte par paliers (`prix_blink_paliers`) avec les Blinks déjà achetés, par toute la table
 * ou par `j` seul (`prix_blink_portee`). Un Blink volé, gagné ou perdu ne compte pas, et un joueur parti compte toujours.
 */
export function prixPleinBlink(p: Partie, j?: JoueurEtat): number {
  const { prix_blink_paliers: paliers, prix_blink_portee: portee } = p.reglages;
  const acheteurs = portee === "table" ? p.s.joueurs : j ? [j] : [];
  const achats = acheteurs.reduce((n, x) => n + x.stats.blinksAchetes, 0);
  return paliers[Math.min(achats, paliers.length - 1)] as number;
}

/** Prix du prochain Blink pour ce joueur, promotion de l’événement « Blink en promotion » comprise. */
export function prixBlinkJoueur(p: Partie, j: JoueurEtat): number {
  return Math.max(1, prixPleinBlink(p, j) - remiseBlink(p));
}

/** Peut-on proposer le Blink au joueur actif ? Assez de pièces, un seul achat par tour, 4 Blinks au plus. */
export function peutAcheterBlink(p: Partie, j: JoueurEtat): boolean {
  return !j.tour.acheteurBlink && j.blinks < BLINKS_MAX && j.pieces >= prixBlinkJoueur(p, j);
}

/** Débite et donne le Blink, puis le déplace immédiatement. */
export function acheterBlink(p: Partie, j: JoueurEtat): void {
  const prix = prixBlinkJoueur(p, j);
  if (j.pieces < prix || j.blinks >= BLINKS_MAX) return;
  j.pieces -= prix;
  j.blinks += 1;
  j.stats.piecesDepensees += prix;
  j.stats.blinksAchetes += 1;
  j.tour.acheteurBlink = true;
  p.s.blinkAchete = true;
  p.evenement({ type: "blink_achete", joueurId: j.id, prix });
  p.evenement({ type: "pieces", joueurId: j.id, delta: -prix, raison: "Blink" });
  replacerBlink(p, j);
}

/**
 * Où le Blink peut se poser : une case bleue, jamais celle d’un joueur, ni à moins de `blink.distance_min` cases devant
 * lui, quel que soit son chemin (navettes comprises, à quai ou non). `garder` restreint le choix, à un quartier par exemple.
 */
export function placesBlink(p: Partie, garder: (c: IdCase) => boolean = () => true): IdCase[] {
  return p.graphe.emplacementsBlink.filter(
    (c) => c !== p.s.caseBlink && garder(c) && ecartJoueurs(p, c) >= p.reglages.blink.distance_min,
  );
}

/** Places permises dans un quartier (événement « Le Blink déménage », Lunette) ; vide : aucune. */
export function placesBlinkDuQuartier(p: Partie, quartier: QuartierPlateau): IdCase[] {
  return placesBlink(p, (c) => quartierDe(p.graphe, c) === quartier);
}

/** Pose le Blink sur cette case, prise dans `placesBlink`. */
export function deplacerBlink(p: Partie, vers: IdCase): void {
  const de = p.s.caseBlink;
  if (de === vers) return;
  p.s.caseBlink = vers;
  p.evenement({ type: "blink_deplace", de, vers });
}

/** Nombre de cases entre le Blink posé en `c` et le joueur le plus proche derrière lui (0 : un joueur est dessus). */
function ecartJoueurs(p: Partie, c: IdCase): number {
  return Math.min(99, ...p.s.joueurs.flatMap((j) => (j.position && !j.retire ? [p.graphe.distance(j.position, c)] : [])));
}

/** Aucune place à la bonne distance, ce qui arrive à 8 joueurs sur les petits plateaux : les emplacements les plus loin des joueurs. */
function placesLesPlusLoin(p: Partie): IdCase[] {
  const cases = p.graphe.emplacementsBlink.filter((c) => c !== p.s.caseBlink);
  const mieux = Math.max(...cases.map((c) => ecartJoueurs(p, c)));
  return cases.filter((c) => ecartJoueurs(p, c) === mieux);
}

/**
 * Réapparition du Blink : parmi les places permises (`placesBlink`), celle qui minimise la distance moyenne aux joueurs
 * qui ont le moins de Blinks, avec un peu de bruit. `acheteur` est exclu de cette moyenne, mais pas de la distance
 * minimale : personne ne rachète un Blink juste devant soi.
 */
export function replacerBlink(p: Partie, acheteur?: JoueurEtat): void {
  if (!p.s.blinkAchete && !p.s.blinkEnvole) return;
  let restants = p.actifs().filter((j) => j.id !== acheteur?.id && j.position);
  if (restants.length === 0) restants = p.actifs().filter((j) => j.position);
  const moins = Math.min(...restants.map((j) => j.blinks));
  restants = restants.filter((j) => j.blinks === moins);
  const permises = placesBlink(p);
  const candidats = permises.length > 0 ? permises : placesLesPlusLoin(p);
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
