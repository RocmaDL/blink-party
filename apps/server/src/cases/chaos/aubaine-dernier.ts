import { nombre, type ModuleChaos } from "./contrat.js";

export const aubaineDernier: ModuleChaos = {
  id: "aubaine_dernier",
  nom: "Aubaine du dernier",
  bon: true,
  gros: false,
  dureeSceneSecondes: 5,
  resoudre({ api, joueur, params }) {
    const classement = api.classement();
    const dernier = classement[classement.length - 1];
    const estDernier = dernier?.id === joueur.id;
    api.gagnerPieces(joueur.id, nombre(params, estDernier ? "dernier" : "autre"), "aubaine du dernier");
    return estDernier ? `${joueur.pseudo} est dernier : gros lot.` : `${joueur.pseudo} n’est pas dernier : petit lot.`;
  },
};
