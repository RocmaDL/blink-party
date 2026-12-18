import { nombre, type ModuleChaos } from "./contrat.js";

export const potCommun: ModuleChaos = {
  id: "pot_commun",
  nom: "Pot commun",
  bon: true,
  gros: true,
  dureeSceneSecondes: 6,
  resoudre({ api, joueur, params }) {
    const mise = nombre(params, "mise");
    for (const autre of api.actifs()) {
      if (autre.id !== joueur.id) api.transfererPieces(autre.id, joueur.id, mise, "pot commun");
    }
    return `Tout le monde cotise pour ${joueur.pseudo}.`;
  },
};
