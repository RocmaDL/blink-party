import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Panneau",
  famille: "structure",
  role: "Un cadre qui regroupe des éléments d’un même sujet, avec un titre si besoin.",
  surfaces: ["tele", "telephone"],
  variantes: {
    releve: "Aplat clair. Sur le fond outremer de la télé ou nuit du téléphone.",
    nuit: "Aplat sombre. Pendant un mini-jeu, le fond de la télé est déjà relevé : prendre celui-ci.",
    contour: "Bordure seule. Pour un groupe secondaire.",
  },
  etats: ["repos"],
  pasPour: "Une image, une carte ou une vidéo (CadreMedia). Une rangée d’une liste (Ligne). Un message (Message). Pas de panneau dans un panneau.",
  motsCles: ["panneau", "encadre", "boite"],
};
