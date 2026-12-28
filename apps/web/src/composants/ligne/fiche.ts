import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Ligne",
  famille: "structure",
  role: "Une rangée d’une liste : un signe à gauche, un titre et son détail, un état ou une action à droite.",
  surfaces: ["telephone", "tele"],
  variantes: {
    pleine: "Avec un fond. Pour des rangées qui se choisissent ou se comparent.",
    nue: "Sans fond. Pour une liste secondaire, à côté d’une image.",
  },
  etats: ["repos", "appui", "choisie", "désactivée", "partiel", "fait"],
  pasPour: "Une liste de joueurs (ListeJoueurs). Un classement (Classement). Un bouton seul (Bouton).",
  motsCles: ["ligne", "rangee", "item"],
};
