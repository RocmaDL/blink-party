import type { ModuleChaos } from "./contrat.js";

export const teleport: ModuleChaos = {
  id: "teleport",
  nom: "Téléportation",
  bon: true,
  gros: false,
  dureeSceneSecondes: 5,
  resoudre({ api, joueur }) {
    const cases = api.plateau.destinations().filter((c) => c !== joueur.position);
    api.deplacerPlusTard(joueur.id, api.rng.choisir(cases));
    return `${joueur.pseudo} disparaît… et réapparaît ailleurs.`;
  },
};
