import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "CadreMedia",
  famille: "media",
  role: "Le cadre d’une image, d’une carte ou d’une vidéo, avec son crédit et ce qui la remplace en cas d’erreur.",
  surfaces: ["tele", "telephone"],
  variantes: {
    image: "Une image carrée : pochette, photo. Un mot ou un dessin la remplace si elle ne se charge pas.",
    libre: "Un contenu dessiné par le jeu : carte, vidéo, SVG. Il prend la largeur disponible.",
  },
  etats: ["repos", "erreur"],
  pasPour: "Regrouper du texte ou des boutons (Panneau). Une vidéo plein écran, sans cadre.",
  motsCles: ["cadre", "image", "photo", "pochette", "media"],
};
