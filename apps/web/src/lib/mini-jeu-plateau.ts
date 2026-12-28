// Un mini-jeu dont la télé est une scène du plateau Godot (rendu `godot`, voir mini-jeux/rendu.tsx) : qui affiche quoi, et
// quand. Fonction pure, testée. L’iframe du plateau reste chargée toute la partie : il suffit de la laisser voir.
//
// La page garde l’intro (« Clin d’œil n° 3 ») et le classement final, communs à tous les mini-jeux. En jeu (entraînement compris), elle
// s’efface dès que Godot a dit que sa scène est dessinée (`miniJeuPret`) ; d’ici là, ou en cas de panne, elle montre la vue de secours.

import type { SousPhaseMiniJeu } from "@blink/shared";
import type { RenduDeclare } from "../mini-jeux/types";
import { seJoue } from "./presentation.ts";

export interface SituationMiniJeu {
  /** L’écran affiché par la télé, une fois les paupières rouvertes. */
  ecran: string;
  id: string | null;
  sousPhase: SousPhaseMiniJeu | null;
  rendu: RenduDeclare["tele"] | undefined;
  plateauPret: boolean;
  /** Mini-jeu dont Godot a dessiné la scène, d’après son dernier `miniJeuPret`. */
  scenePrete: string | null;
}

export interface PartDuPlateau {
  /** Mini-jeu à raconter à Godot ; `null` : aucun, il rend le plateau. */
  id: string | null;
  /** Le plateau dessine, même sous l’écran de la page : c’est ainsi que sa scène se charge et répond. */
  visible: boolean;
  /** La page n’affiche rien : Godot est seul à l’écran. */
  seul: boolean;
}

export function partDuPlateau({ ecran, id, sousPhase, rendu, plateauPret, scenePrete }: SituationMiniJeu): PartDuPlateau {
  if (ecran !== "mini_jeu" || id === null || rendu !== "godot") return { id: null, visible: false, seul: false };
  const visible = plateauPret && sousPhase !== "resultats";
  return { id, visible, seul: visible && seJoue(sousPhase) && scenePrete === id };
}
