import type { ModuleBonus } from "./contrat.js";

export const sansFaute: ModuleBonus = {
  id: "sans_faute",
  libelle: "Sans faute",
  statistique: "Le moins de cases rouges visitées (au moins 4 tours joués)",
  valeur: (j) => -j.stats.casesRouges,
  eligible: (j) => j.stats.toursJoues >= 4,
};
