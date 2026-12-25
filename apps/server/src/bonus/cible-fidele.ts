import type { ModuleBonus } from "./contrat.js";

export const cibleFidele: ModuleBonus = {
  id: "cible_fidele",
  libelle: "Dans le mille",
  statistique: "Objets utilisés contre un autre joueur",
  valeur: (j) => j.stats.objetsContreAutre,
  eligible: (j) => j.stats.objetsContreAutre >= 2,
};
