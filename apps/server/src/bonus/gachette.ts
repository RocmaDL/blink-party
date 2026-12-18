import type { ModuleBonus } from "./contrat.js";

export const gachette: ModuleBonus = {
  id: "gachette",
  libelle: "Gâchette",
  statistique: "Objets utilisés",
  valeur: (j) => j.stats.objetsUtilises,
  eligible: (j) => j.stats.objetsUtilises >= 3,
};
