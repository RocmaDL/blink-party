// Achat du Blink en passant (étapes 5 et 6) et réapparition du Blink.
import type { IdCase } from "@blink/shared";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

export function acheteurs(p: Partie): JoueurEtat[] {
  return p.joueursEnPriorite().filter((j) => j.tour.acheteurBlink);
}

function acheter(p: Partie, j: JoueurEtat): void {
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
}

export function repondreBlink(p: Partie, j: JoueurEtat, accepte: boolean): void {
  if (p.s.phase !== "blink") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment d’acheter le Blink.");
  if (!j.tour.acheteurBlink) throw new ErreurJeu("pas_acheteur", "Tu ne peux pas acheter le Blink ce tour-ci.");
  if (j.tour.reponseBlink !== null) throw new ErreurJeu("deja_repondu", "Tu as déjà répondu.");
  if (accepte) acheter(p, j);
  else j.tour.reponseBlink = false;
  p.signaler();
  verifierFermetureBlink(p);
}

/** Entrée dans la phase : les bots et les absents achètent automatiquement. */
export function ouvrirBlink(p: Partie): void {
  for (const j of acheteurs(p)) {
    if (j.estBot || !j.connecte) acheter(p, j);
  }
  if (acheteurs(p).every((j) => j.tour.reponseBlink !== null)) p.minuterPhase(1500, () => finBlink(p));
  else p.minuterPhase(p.durees.blinkMs, () => finBlink(p));
}

export function verifierFermetureBlink(p: Partie): void {
  if (p.s.phase !== "blink") return;
  const attendus = acheteurs(p).filter((j) => j.connecte || j.estBot);
  if (attendus.every((j) => j.tour.reponseBlink !== null)) {
    p.annulerMinuteurs();
    p.minuterPhase(1500, () => finBlink(p));
  }
}

/** Sans réponse au bout de 4 s, l’achat se fait. */
export function finBlink(p: Partie): void {
  for (const j of acheteurs(p)) {
    if (j.tour.reponseBlink === null) acheter(p, j);
  }
  p.aller("resolution");
}

/**
 * Réapparition du Blink : sur l’emplacement qui minimise la distance moyenne aux joueurs qui n’ont pas acheté
 * ce tour (game-design/05-plateaux.md).
 */
export function replacerBlink(p: Partie): void {
  if (!p.s.blinkAchete && !p.s.blinkEnvole) return;
  const acheteursEffectifs = new Set(p.actifs().filter((j) => j.tour.reponseBlink === true).map((j) => j.id));
  let restants = p.actifs().filter((j) => !acheteursEffectifs.has(j.id) && j.position);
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
