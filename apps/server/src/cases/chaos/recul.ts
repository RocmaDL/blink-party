import { nombre, type ModuleChaos } from "./contrat.js";

export const recul: ModuleChaos = {
  id: "recul",
  nom: "Marche arrière",
  bon: false,
  possible: ({ api, joueur, params }) => joueur.position !== null && api.plateau.reculerSurAnneau(joueur.position, nombre(params, "cases")) !== joueur.position,
  preparer({ api, joueur, params }) {
    const n = nombre(params, "cases");
    return {
      description: `${joueur.pseudo} recule de ${n}\u00a0cases.`,
      appliquer: () => {
        if (joueur.position) api.deplacerPlusTard(joueur.id, api.plateau.reculerSurAnneau(joueur.position, n));
      },
    };
  },
};
