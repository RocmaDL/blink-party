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
      return `${joueur.pseudo} est en tête : la taxe lui revient.`;
    }
    api.transfererPieces(premier.id, joueur.id, montant, "taxe du premier");
    return `${premier.pseudo} paie la taxe à ${joueur.pseudo}.`;
  },
};
