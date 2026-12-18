import { nombre, type ModuleChaos } from "./contrat.js";

export const taxePremier: ModuleChaos = {
  id: "taxe_premier",
  nom: "Taxe du premier",
  bon: true,
  gros: true,
  dureeSceneSecondes: 8,
  resoudre({ api, joueur, params }) {
    const premier = api.classement()[0];
    const montant = nombre(params, "montant");
    if (!premier || premier.id === joueur.id) {
      api.gagnerPieces(joueur.id, montant / 2, "taxe du premier");
    } else {
      api.transfererPieces(premier.id, joueur.id, montant, "taxe du premier");
    }
    return "Le premier paie la taxe.";
  },
};
