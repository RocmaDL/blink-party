// La Citerne (case C0) : toutes les pièces perdues « vers la banque » y coulent (`ApiEffets.perdrePieces`, un seul point du
// moteur), jusqu’à son maximum. S’arrêter pile dessus gagne tout. Un vol, un péage, un duel, un Blink ou un objet de la
// Station ne passent pas par elle.
import { aMecanique, type IdJoueur } from "@blink/shared";
import { presenterNotion } from "./notions.js";
import type { Partie } from "./partie.js";

/** Le plateau a-t-il une Citerne ? Sans elle, une pièce perdue est perdue pour de bon. */
export function citerneActive(p: Partie): boolean {
  return p.reglages.attractions.actif && aMecanique(p.graphe.plateau, "citerne");
}

/** Des pièces perdues coulent dans la Citerne ; ce qui dépasse le maximum est perdu pour de bon. */
export function verserCiterne(p: Partie, joueurId: IdJoueur | null, montant: number): void {
  if (!citerneActive(p)) return;
  if (p.versementGroupe !== null) {
    p.versementGroupe += montant;
    return;
  }
  const verse = Math.min(montant, p.reglages.attractions.citerne.max - p.s.citerne);
  if (verse <= 0) return;
  p.s.citerne += verse;
  p.evenement({ type: "citerne", joueurId, delta: verse, total: p.s.citerne });
  // Première perte : on dit où vont les pièces. Seulement à l’étape « case », où la télé a le temps de le lire.
  if (p.s.phase === "tour_joueur" && p.s.etape === "case") presenterNotion(p, "citerne");
}

/** Mises perdues (paris-moteur.ts) : elles coulent sans leur scène à la télé. Renvoie le nouveau total, null s’il ne change pas. */
export function verserSansScene(p: Partie, montant: number): number | null {
  if (!citerneActive(p)) return null;
  const verse = Math.min(montant, p.reglages.attractions.citerne.max - p.s.citerne);
  if (verse <= 0) return null;
  p.s.citerne += verse;
  return p.s.citerne;
}

/** Plusieurs joueurs perdent d’un coup (Grand arrosage) : un seul versement, après toutes les pertes. */
export function verserEnsemble(p: Partie, pertes: () => void): void {
  p.versementGroupe = 0;
  let total = 0;
  try {
    pertes();
  } finally {
    total = p.versementGroupe ?? 0;
    p.versementGroupe = null;
  }
  verserCiterne(p, null, total);
}

/** Arrêt pile sur la Citerne : le joueur prend tout, elle repart de son fond. */
export function viderCiterne(p: Partie, joueurId: IdJoueur): void {
  if (!citerneActive(p)) return;
  const montant = p.s.citerne;
  p.s.citerne = p.reglages.attractions.citerne.reste;
  p.evenement({ type: "citerne_videe", joueurId, montant, total: p.s.citerne });
  p.api.gagnerPieces(joueurId, montant, "Citerne");
  if (p.s.phase === "tour_joueur" && p.s.etape === "case") presenterNotion(p, "citerne");
}
