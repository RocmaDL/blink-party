import type { ModuleCase } from "./contrat.js";

export const caseRouge: ModuleCase = {
  id: "rouge",
  nomAffiche: "Case rouge",
  couleurTravail: "rouge",
  declencheur: "arret",
  poids: "petit",
  dureeSceneSecondes: 0,
  resoudre({ api, joueur }) {
    joueur.stats.casesRouges += 1;
    api.perdrePieces(joueur.id, api.reglages.cases.rouge * api.facteurDuSoir, "case rouge");
  },
};
