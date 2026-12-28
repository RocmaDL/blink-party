import type { ModuleBonus } from "./contrat.js";

export const gachette: ModuleBonus = {
  id: "gachette",
  libelle: "Touche-à-tout",
  statistique: "Objets utilisés",
  valeur: (j) => j.stats.objetsUtilises,
  eligible: (j) => j.stats.objetsUtilises >= 3,
};
