import type { ModuleEvenement } from "./contrat.js";

/** Effet lu par `listeNavettesOuvertes`. Sans objet si les trois navettes sont déjà ouvertes. */
export const grandDepart: ModuleEvenement = {
  id: "grand_depart",
  nom: "Grand départ",
  dureeTours: 1,
  preparer: (ctx) => (ctx.api.plateau.aDesNavettes() && ctx.ouvertes.size < 3 ? {} : null),
  texte: () => "Les trois navettes sont à quai pendant ce tour.",
  rappel: () => "trois navettes ouvertes",
};
