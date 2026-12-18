import { nombre, type ModuleChaos } from "./contrat.js";

export const pluie: ModuleChaos = {
  id: "pluie",
  nom: "Pluie de pièces",
  bon: true,
  gros: false,
  dureeSceneSecondes: 4,
  resoudre({ api, joueur, params }) {
    api.gagnerPieces(joueur.id, nombre(params, "pieces"), "pluie de pièces");
    return `Il pleut des pièces sur ${joueur.pseudo}.`;
  },
};
