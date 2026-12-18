import type { ModuleBonus } from "./contrat.js";

export const pickpocket: ModuleBonus = {
  id: "pickpocket",
  libelle: "Pickpocket",
  statistique: "Pièces prises à d’autres joueurs",
  valeur: (j) => j.stats.piecesPrises,
  eligible: (j) => j.stats.piecesPrises >= 6,
};
