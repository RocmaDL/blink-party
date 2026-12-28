import type { ModuleCase } from "./contrat.js";

export const caseBleue: ModuleCase = {
  id: "bleue",
  nomAffiche: "Case bleue",
  couleurTravail: "bleu",
  declencheur: "arret",
  poids: "petit",
  dureeSceneSecondes: 0,
  resoudre({ api, joueur }) {
    api.gagnerPieces(joueur.id, api.reglages.cases.bleue * api.facteurDuSoir, "case bleue");
  },
};
