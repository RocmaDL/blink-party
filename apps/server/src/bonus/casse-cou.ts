import type { ModuleBonus } from "./contrat.js";

export const casseCou: ModuleBonus = {
  id: "casse_cou",
  libelle: "Casse-cou",
  statistique: "Cases Chaos visitées",
  valeur: (j) => j.stats.chaosVisites,
  eligible: (j) => j.stats.chaosVisites >= 2,
  applicable: (plateau) => [...plateau.types.values()].includes("chaos"),
};
