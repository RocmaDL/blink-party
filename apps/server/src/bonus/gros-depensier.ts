import type { ModuleBonus } from "./contrat.js";

export const grosDepensier: ModuleBonus = {
  id: "gros_depensier",
  libelle: "Gros dépensier",
  statistique: "Pièces dépensées (objets et Blinks)",
  valeur: (j) => j.stats.piecesDepensees,
  eligible: (j) => j.stats.piecesDepensees >= 20,
};
