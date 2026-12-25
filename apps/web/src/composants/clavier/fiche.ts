import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Clavier",
  famille: "saisie",
  role: "Un clavier AZERTY dessiné par le jeu, pour écrire un mot sans ouvrir celui du téléphone : ni correcteur ni suggestions.",
  surfaces: ["telephone"],
  variantes: {},
  etats: ["repos", "appui", "désactivé (Envoyer)"],
  pasPour: "Une réponse libre où l’orthographe ne compte pas, un nombre ou un pseudo (Champ).",
  motsCles: ["clavier", "azerty", "touches", "lettres"],
};
