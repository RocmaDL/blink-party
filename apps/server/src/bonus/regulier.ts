import type { ModuleBonus } from "./contrat.js";

export const regulier: ModuleBonus = {
  id: "regulier",
  libelle: "Métronome",
  statistique: "Meilleur rang moyen aux mini-jeux",
  valeur: (j) => (j.stats.rangsMiniJeu.length === 0 ? -99 : -j.stats.rangsMiniJeu.reduce((a, b) => a + b, 0) / j.stats.rangsMiniJeu.length),
  eligible: (j) => j.stats.rangsMiniJeu.length >= 3,
};
