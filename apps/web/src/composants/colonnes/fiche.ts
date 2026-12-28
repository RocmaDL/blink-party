import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Colonnes",
  famille: "structure",
  role: "L’écran de jeu de la télé en deux colonnes : le sujet à gauche, les joueurs à droite.",
  surfaces: ["tele"],
  variantes: {
    moities: "Deux moitiés. Le choix par défaut : une question et une liste de joueurs.",
    etroite: "Petite colonne à gauche : un nombre, un dessin. Le classement prend le reste.",
    large: "Grande colonne à gauche : une carte, une image. La liste compacte à côté.",
    classement: "Une image à gauche, le Classement final à droite, pseudos et scores entiers.",
  },
  etats: ["repos"],
  pasPour: "Le téléphone (Gabarit). Une image plein écran, avec une bande en bas.",
  motsCles: ["colonnes", "deux colonnes", "page tele", "mise en page"],
};
