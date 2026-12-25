import type { ModuleBonus } from "./contrat.js";

export const grosDepensier: ModuleBonus = {
  id: "gros_depensier",
  libelle: "Panier percé",
  statistique: "Pièces dépensées, quel que soit l’achat",
  valeur: (j) => j.stats.piecesDepensees,
  eligible: (j) => j.stats.piecesDepensees >= 20,
};
