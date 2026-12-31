// Films de présentation et entraînement : ce que la télé et les téléphones partagent. Fonctions pures (presentation.test.ts).

import type { SousPhaseMiniJeu, VoteDePassage } from "@blink/shared";

/** Le mini-jeu se joue, pour de vrai ou pour de faux : mêmes écrans, mêmes règles, même scène. */
export const seJoue = (sousPhase: SousPhaseMiniJeu | string | null | undefined): boolean => sousPhase === "jeu" || sousPhase === "entrainement";

/** « 2 / 4 » : ceux qui veulent passer, sur ceux qu’on attend. */
export const compteVote = ({ passes, attendus }: Pick<VoteDePassage, "passes" | "attendus">): string => `${Math.min(passes.length, attendus)}\u00a0/\u00a0${attendus}`;

/**
 * Où reprendre un film, en secondes : au début, sauf si la télé vient d’être rechargée au milieu. Le serveur l’arrête à `finA`,
 * qui laisse un peu de marge après la vraie fin : au pire, on reprend quelques secondes trop tôt.
 */
export function positionDuFilm({ dureeS, finA, maintenant }: { dureeS: number; finA: number; maintenant: number }): number {
  if (!Number.isFinite(dureeS) || dureeS <= 0) return 0;
  const position = dureeS - (finA - maintenant) / 1000;
  // Moins d’une seconde de retard : c’est le temps d’ouvrir le fichier, pas un rechargement.
  return position < 1 ? 0 : Math.min(position, dureeS);
}

/** Le fichier d’un film de présentation. */
export const adresseFilm = (id: string): string => `/presentations/${encodeURIComponent(id)}.mp4`;
