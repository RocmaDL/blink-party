import type { ModuleBonus } from "./contrat.js";

export const collectionneur: ModuleBonus = {
  id: "collectionneur",
  libelle: "Collectionneur",
  statistique: "Objets achetés à la Station",
  valeur: (j) => j.stats.objetsAchetes,
  eligible: (j) => j.stats.objetsAchetes >= 2,
};
