import type { ModuleCase } from "./contrat.js";

/** Case d’une nouveauté pas encore ouverte (moteur/evolution-moteur.ts) : deux pièces, rien d’autre. */
export const casePetite: ModuleCase = {
  id: "petite",
  nomAffiche: "Petite case",
  couleurTravail: "bleu pâle",
  declencheur: "arret",
  poids: "petit",
  dureeSceneSecondes: 0,
  resoudre({ api, joueur }) {
    api.gagnerPieces(joueur.id, api.reglages.cases.petite, "petite case");
  },
};
