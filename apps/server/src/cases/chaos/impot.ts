import { nPieces } from "../../attractions/contrat.js";
import { nombre, partDe, type ModuleChaos } from "./contrat.js";

export const impot: ModuleChaos = {
  id: "impot",
  nom: "Impôt surprise",
  bon: false,
  possible: ({ api }) => api.actifs().some((j) => j.pieces > 0),
  preparer({ api, joueur, params }) {
    const part = nombre(params, "part");
    const parts = api.actifs().map((j) => ({ id: j.id, perte: partDe(j.pieces, part) }));
    const total = parts.reduce((t, x) => t + x.perte, 0);
    return {
      description: `${joueur.pseudo} déclenche l’impôt\u00a0: la table perd ${nPieces(total)} en tout.`,
      appliquer: () => api.perdreEnsemble(() => parts.forEach((x) => api.perdrePieces(x.id, x.perte, "impôt surprise"))),
    };
  },
};
