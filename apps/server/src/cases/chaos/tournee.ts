import { nombre, type ModuleChaos } from "./contrat.js";

export const tournee: ModuleChaos = {
  id: "tournee",
  nom: "Tournée générale",
  bon: false,
  gros: true,
  dureeSceneSecondes: 4,
  resoudre({ api, joueur, params }) {
    const autres = api.rng.melanger(api.actifs().filter((j) => j.id !== joueur.id));
    const k = Math.min(nombre(params, "max"), autres.length);
    const parJoueur = nombre(params, "par_joueur");
    let restant = joueur.pieces;
    for (const cible of autres.slice(0, k)) {
      if (restant < parJoueur) break;
      restant -= api.transfererPieces(joueur.id, cible.id, parJoueur, "tournée générale");
    }
    return `${joueur.pseudo} offre sa tournée.`;
  },
};
