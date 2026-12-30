import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "DemandeAction",
  famille: "action",
  role: "Le jeu attend ce joueur : sa couleur, « À toi ! » si c’est son tour ou la question en titre, un gros bouton et un bouton calme. Elle occupe tout l’écran sous l’en-tête.",
  surfaces: ["telephone"],
  variantes: {
    ample: "Une question simple : un grand dessin, puis oui ou non.",
    serree: "Le contenu a besoin de place : une carte, un étal, des joueurs à viser.",
  },
  etats: ["repos", "attente", "désactivé", "inerte"],
  pasPour: "Un écran où personne n’est attendu (EcranCentre), un choix pendant un mini-jeu (Choix), une confirmation par-dessus l’écran (Feuille).",
  motsCles: ["demande", "a-toi", "appel-joueur", "decision"],
};
