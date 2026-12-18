import { nombre, type ModuleChaos } from "./contrat.js";

export const facture: ModuleChaos = {
  id: "facture",
  nom: "Facture surprise",
  bon: false,
  gros: false,
  dureeSceneSecondes: 4,
  resoudre({ api, joueur, params }) {
    api.perdrePieces(joueur.id, -nombre(params, "pieces"), "facture surprise");
    return `Une facture tombe sur ${joueur.pseudo}.`;
  },
};
