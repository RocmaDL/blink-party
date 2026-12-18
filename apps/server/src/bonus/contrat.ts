// Contrat d’une catégorie de Blink filant (game-design/06-bonus-de-fin.md). Une catégorie = une statistique
// suivie par le moteur (jamais par un mini-jeu), un libellé, un minimum d’activité et une fonction de score.
import type { GraphePlateau } from "../moteur/plateau.js";
import type { JoueurEtat } from "../moteur/types.js";

export interface ModuleBonus {
  id: string;
  libelle: string;
  /** Statistique mesurée, en une phrase. */
  statistique: string;
  /** Plus la valeur est haute, mieux c’est. */
  valeur(joueur: JoueurEtat): number;
  /** Le joueur atteint-il le minimum d’activité de la catégorie ? */
  eligible(joueur: JoueurEtat): boolean;
  /** Catégorie jouable sur ce plateau ? (navettes, Chaos…) */
  applicable?(plateau: GraphePlateau): boolean;
}
