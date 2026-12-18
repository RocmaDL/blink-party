import type { ModuleBonus } from "./contrat.js";

export const cibleFidele: ModuleBonus = {
  id: "cible_fidele",
  libelle: "Cible fidèle",
  statistique: "Objets utilisés contre un autre joueur",
  valeur: (j) => j.stats.objetsContreAutre,
  eligible: (j) => j.stats.objetsContreAutre >= 2,
};
