import type { ModuleCase } from "./contrat.js";

export const caseRouge: ModuleCase = {
  id: "rouge",
  nomAffiche: "Case rouge",
  couleurTravail: "rouge",
  declencheur: "arret",
  poids: "petit",
  dureeSceneSecondes: 0,
  texteTele: ({ joueur }) => `${joueur.pseudo} perd 3 pièces.`,
  resoudre({ api, joueur }) {
    joueur.stats.casesRouges += 1;
    api.perdrePieces(joueur.id, api.reglages.cases.rouge, "case rouge");
  },
};
