import { nombre, type ModuleChaos } from "./contrat.js";

/** Roulette à la tarte : 6 tartes dont 1 piégée. Le choix de la tarte est tiré par le serveur (pas d’écran dédié). */
export const tarte: ModuleChaos = {
  id: "tarte",
  nom: "Roulette à la tarte",
  bon: true,
  gros: true,
  dureeSceneSecondes: 10,
  resoudre({ api, joueur, params }) {
    const tartes = nombre(params, "tartes");
    const piegee = api.rng.entier(1, tartes) === 1;
    if (piegee) {
      api.perdrePieces(joueur.id, nombre(params, "perte"), "tarte piégée");
    } else {
      api.gagnerPieces(joueur.id, nombre(params, "gain"), "tarte");
    }
    api.scene("roulette_tarte", 10_000, { joueurId: joueur.id, tartes, piegee });
    return piegee ? `${joueur.pseudo} prend la tarte piégée en pleine figure.` : `${joueur.pseudo} choisit une tarte et la savoure.`;
  },
};
