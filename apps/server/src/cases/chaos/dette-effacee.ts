import { nombre, type ModuleChaos } from "./contrat.js";

export const detteEffacee: ModuleChaos = {
  id: "dette_effacee",
  nom: "Dette effacée",
  bon: true,
  gros: false,
  dureeSceneSecondes: 4,
  resoudre({ api, joueur, params }) {
    api.gagnerPieces(joueur.id, nombre(params, "pieces"), "dette effacée");
    return "Une dette est effacée.";
  },
};
