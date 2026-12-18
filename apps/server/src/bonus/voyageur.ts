import type { ModuleBonus } from "./contrat.js";

export const voyageur: ModuleBonus = {
  id: "voyageur",
  libelle: "Voyageur",
  statistique: "Navettes empruntées",
  valeur: (j) => j.stats.navettes,
  eligible: (j) => j.stats.navettes >= 2,
  applicable: (plateau) => plateau.ids.some((id) => plateau.navetteDeCase(id) !== null),
};
