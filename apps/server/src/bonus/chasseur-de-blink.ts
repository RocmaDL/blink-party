import type { ModuleBonus } from "./contrat.js";

export const chasseurDeBlink: ModuleBonus = {
  id: "chasseur_blink",
  libelle: "Chasseur de Blink",
  statistique: "Blinks achetés",
  valeur: (j) => j.stats.blinksAchetes,
  eligible: (j) => j.stats.blinksAchetes >= 2,
};
