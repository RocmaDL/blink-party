import type { ModuleCase } from "./contrat.js";

export const caseBleue: ModuleCase = {
  id: "bleue",
  nomAffiche: "Case bleue",
  couleurTravail: "bleu",
  declencheur: "arret",
  poids: "petit",
  dureeSceneSecondes: 0,
  texteTele: ({ joueur }) => `${joueur.pseudo} ramasse 3 pièces.`,
  resoudre({ api, joueur }) {
    api.gagnerPieces(joueur.id, api.reglages.cases.bleue, "case bleue");
  },
};
