import type { ModuleBonus } from "./contrat.js";

export const chasseurDeBlink: ModuleBonus = {
  id: "chasseur_blink",
  libelle: "Chasse au Blink",
  statistique: "Blinks achetés",
  valeur: (j) => j.stats.blinksAchetes,
  eligible: (j) => j.stats.blinksAchetes >= 2,
};
