/**
 * Progression de l’écran de chargement de la Télé, de 0 à 1, jamais en recul :
 *  - connexion au serveur et création de la partie : jusqu’à 10 % ;
 *  - téléchargement de l’export Godot : de 10 à 90 % (messages `chargement`) ;
 *  - préparation de la scène : de 90 à 100 %, jusqu’au `pret` de Godot.
 */

export const PART_CONNEXION = 0.1;
export const PART_TELECHARGEMENT = 0.8;
export const SEUIL_PREPARATION = PART_CONNEXION + PART_TELECHARGEMENT;
/** Sans signe de vie de Godot, la préparation ne dépasse jamais ce seuil. */
const PLAFOND_PREPARATION = 0.99;
/** Constante de temps de l’approche du plafond pendant la préparation (en secondes). */
const TAU_PREPARATION = 2;

export interface EntreeProgression {
  /** Partie créée, état reçu. Avant : la barre n’avance que d’un cran (accueil : début de la barre). */
  connecte: boolean;
  /** Téléchargement de l’export, de 0 à 1 (0 tant qu’aucun message n’est arrivé). */
  telechargement: number;
  /** Godot a signalé `pret`. */
  pret: boolean;
  /** Secondes écoulées depuis la fin du téléchargement. */
  secondesPreparation: number;
}

export function progressionBrute({ connecte, telechargement, pret, secondesPreparation }: EntreeProgression): number {
  if (pret) return 1;
  if (!connecte) return 0.04;
  const t = Math.min(1, Math.max(0, telechargement));
  if (t < 1) return PART_CONNEXION + PART_TELECHARGEMENT * t;
  const reste = PLAFOND_PREPARATION - SEUIL_PREPARATION;
  return SEUIL_PREPARATION + reste * (1 - Math.exp(-Math.max(0, secondesPreparation) / TAU_PREPARATION));
}

/** Garde la plus grande valeur vue : la barre ne recule jamais. */
export function sansRecul(precedent: number, suivant: number): number {
  return Math.min(1, Math.max(precedent, suivant));
}
