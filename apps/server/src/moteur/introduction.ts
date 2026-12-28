// Phase « introduction » (entre le lobby et le dé d’ordre) : le film « Le but du jeu », puis le dé d’ordre. Le reste du jeu
// se découvre en jouant, à l’ouverture de chaque nouveauté (Rocma, 28/12/2026) : ni étape « Tous prêts ? », ni visite guidée.
// Chacun vote « Passer » (presentation-moteur.ts) ; le Capitaine peut aussi passer pour tout le monde (`intro:passer`).
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import { jouerPresentation } from "./presentation-moteur.js";

export function entrerIntroduction(p: Partie): void {
  jouerPresentation(p, "intro", () => p.aller("ordre_passage"));
}

/** Le Capitaine passe l’introduction : direction le dé d’ordre. */
export function passerIntroduction(p: Partie): void {
  if (p.s.phase !== "introduction") throw new ErreurJeu("hors_phase", "L’introduction n’est pas en cours.");
  p.aller("ordre_passage");
}
