import type { ModuleBonus } from "./contrat.js";

export const collectionneur: ModuleBonus = {
  id: "collectionneur",
  libelle: "Belle collection",
  statistique: "Objets achetés",
  valeur: (j) => j.stats.objetsAchetes,
  eligible: (j) => j.stats.objetsAchetes >= 2,
};
