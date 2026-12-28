import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "CartePlateau",
  famille: "media",
  role: "Le plateau à explorer du doigt : pincer, glisser, double appui, recentrer sur soi ou sur le Blink, et toucher une case pour en savoir plus.",
  surfaces: ["telephone"],
  variantes: {},
  etats: ["repos", "geste", "case choisie", "focus"],
  pasPour: "Un aperçu dans un écran déjà plein, ou deux trajets à comparer (MiniCarte) ; la carte du monde d’un mini-jeu.",
  motsCles: ["carte-plateau", "explorer", "zoom", "pincer", "parcours"],
};
