import type { ModuleCase } from "./contrat.js";

export const caseCadeau: ModuleCase = {
  id: "cadeau",
  nomAffiche: "Case cadeau",
  couleurTravail: "orange",
  declencheur: "arret",
  poids: "petit",
  dureeSceneSecondes: 4,
  texteTele: ({ joueur }) => `${joueur.pseudo} ouvre un cadeau.`,
  resoudre({ api, joueur }) {
    const objet = api.donnerObjetGratuit(joueur.id, "cadeau");
    if (objet === null) {
      api.gagnerPieces(joueur.id, api.reglages.cases.cadeau_pieces_si_plein, "cadeau (inventaire plein)");
    }
  },
};
