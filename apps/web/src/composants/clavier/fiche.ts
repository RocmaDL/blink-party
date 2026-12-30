import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Clavier",
  famille: "saisie",
  role: "Un clavier dessiné par le jeu, pour écrire un mot ou un nombre sans ouvrir celui du téléphone : il est déjà là, rien ne bouge, ni correcteur ni suggestions.",
  surfaces: ["telephone"],
  variantes: {
    lettres: "Un mot : AZERTY, au bas de l’écran, sur toute la largeur.",
    chiffres: "Un nombre : un pavé de dix chiffres, sur la feuille d’un `Gabarit`.",
  },
  etats: ["repos", "appui", "désactivé (Envoyer)"],
  pasPour: "Une réponse libre où l’orthographe ne compte pas, ou un pseudo (Champ).",
  motsCles: ["clavier", "azerty", "touches", "lettres", "chiffres", "nombre", "pavé"],
};
