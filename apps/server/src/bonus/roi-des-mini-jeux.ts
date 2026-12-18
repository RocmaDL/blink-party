import type { ModuleBonus } from "./contrat.js";

export const roiDesMiniJeux: ModuleBonus = {
  id: "roi_mini_jeux",
  libelle: "Roi des mini-jeux",
  statistique: "Mini-jeux gagnés",
  valeur: (j) => j.stats.victoiresMiniJeu,
  eligible: (j) => j.stats.victoiresMiniJeu >= 2,
};
