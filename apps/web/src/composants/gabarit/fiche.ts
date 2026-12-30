import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Gabarit",
  famille: "structure",
  role: "L’écran de jeu du téléphone, en trois bandes : la consigne et le temps en haut, le jeu au milieu, l’action sous le pouce.",
  surfaces: ["telephone"],
  variantes: {
    centre: "Le jeu est petit et centré : un nombre, quelques boutons.",
    plein: "Le jeu prend toute la place qui reste : une carte, un dessin.",
    clavier: "On tape du texte : le champ reste en haut, le clavier couvre le bas.",
  },
  etats: ["repos", "réponse envoyée"],
  pasPour: "Un écran sans action (EcranCentre). La télé : chaque jeu y compose sa page.",
  motsCles: ["gabarit", "mise en page", "trois bandes", "layout"],
};
