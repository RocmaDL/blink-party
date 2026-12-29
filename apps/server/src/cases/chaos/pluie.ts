import { nPieces } from "../../attractions/contrat.js";
import { nombre, type ModuleChaos } from "./contrat.js";

export const pluie: ModuleChaos = {
  id: "pluie",
  nom: "Pluie de pièces",
  bon: true,
  preparer({ api, joueur, params }) {
    const gain = nombre(params, "pieces");
    return {
      description: `Grâce à ${joueur.pseudo}, chaque joueur gagne ${nPieces(gain)}.`,
      appliquer: () => api.actifs().forEach((j) => api.gagnerPieces(j.id, gain, "pluie de pièces")),
    };
  },
};
