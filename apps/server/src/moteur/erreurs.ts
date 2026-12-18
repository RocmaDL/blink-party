// Erreur de jeu : le message est écrit en français et affichable tel quel au joueur.
export class ErreurJeu extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ErreurJeu";
  }
}
