import { nPieces } from "../../attractions/contrat.js";
import { nombre, type ModuleChaos } from "./contrat.js";

export const jackpot: ModuleChaos = {
  id: "jackpot",
  nom: "Jackpot",
  bon: true,
  preparer({ api, joueur, params }) {
    const gain = nombre(params, "pieces");
    return {
      description: `Jackpot\u00a0! ${joueur.pseudo} gagne ${nPieces(gain)}.`,
      appliquer: () => void api.gagnerPieces(joueur.id, gain, "jackpot"),
    };
  },
};
