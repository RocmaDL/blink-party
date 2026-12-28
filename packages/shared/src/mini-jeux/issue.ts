/**
 * Ce que l’écran final d’un mini-jeu doit dire du classement. Un classement n’a jamais d’ex æquo : quand deux joueurs ont
 * marqué autant, ou quand personne n’a marqué, le joueur doit savoir ce qui a décidé des rangs.
 */
export interface IssueMiniJeu {
  /** `false` : personne n’a marqué, l’écran ne met personne en avant. */
  gagnant: boolean;
  /** La phrase à afficher sous le classement, ou `null` quand les scores suffisent. */
  departage: string | null;
}
