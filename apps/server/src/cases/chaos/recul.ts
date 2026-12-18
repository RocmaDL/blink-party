import { nombre, type ModuleChaos } from "./contrat.js";

export const recul: ModuleChaos = {
  id: "recul",
  nom: "Recul",
  bon: false,
  gros: false,
  dureeSceneSecondes: 4,
  resoudre({ api, joueur, params }) {
    const n = nombre(params, "cases");
    if (joueur.position) api.deplacerPlusTard(joueur.id, api.plateau.reculerSurAnneau(joueur.position, n));
    return `${joueur.pseudo} recule de ${n} cases.`;
  },
};
