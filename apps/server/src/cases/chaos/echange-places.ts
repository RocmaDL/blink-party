import type { ModuleChaos } from "./contrat.js";

export const echangePlaces: ModuleChaos = {
  id: "echange_places",
  nom: "Danse des places",
  bon: false,
  gros: true,
  dureeSceneSecondes: 8,
  resoudre({ api, joueur }) {
    const autres = api.actifs().filter((j) => j.id !== joueur.id && j.position);
    if (autres.length === 0) return `${joueur.pseudo} danse seul.`;
    const autre = api.rng.choisir(autres);
    api.echangerPlusTard(joueur.id, autre.id);
    return `${joueur.pseudo} et ${autre.pseudo} changent de place.`;
  },
};
