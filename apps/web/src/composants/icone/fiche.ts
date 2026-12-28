import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Icone",
  famille: "structure",
  role: "Une petite icône au trait, dans la couleur du texte : coche, croix, plus, moins, alerte, info, carte, sac, ticket, viser, enregistrer, quatre chevrons.",
  surfaces: ["tele", "telephone"],
  variantes: {},
  etats: ["repos"],
  pasPour: "Un astre de joueur (PionJoueur), une pièce ou un Blink (src/da), un dessin propre à un jeu. Jamais un émoji.",
  motsCles: ["icone", "coche", "chevron", "pictogramme"],
};
