import type { ModuleChaos } from "./contrat.js";

export const cadeauMystere: ModuleChaos = {
  id: "cadeau_mystere",
  nom: "Cadeau mystère",
  bon: true,
  gros: false,
  dureeSceneSecondes: 4,
  resoudre({ api, joueur }) {
    const objet = api.donnerObjetGratuit(joueur.id, "chaos");
    if (objet === null) api.gagnerPieces(joueur.id, api.reglages.cases.cadeau_pieces_si_plein, "colis (inventaire plein)");
    return `${joueur.pseudo} trouve un colis.`;
  },
};
