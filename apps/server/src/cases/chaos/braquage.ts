import { nPieces } from "../../attractions/contrat.js";
import { nombre, partDe, type ContexteChaos, type ModuleChaos } from "./contrat.js";

const butin = ({ joueur, params }: ContexteChaos): number => Math.min(nombre(params, "max"), partDe(joueur.pieces, nombre(params, "part")));

export const braquage: ModuleChaos = {
  id: "braquage",
  nom: "Braquage",
  bon: false,
  possible: ({ joueur }) => joueur.pieces > 0,
  preparer(ctx) {
    const { api, joueur } = ctx;
    const perte = butin(ctx);
    return {
      description: `${joueur.pseudo} se fait braquer et perd ${nPieces(perte)}.`,
      appliquer: () => void api.perdrePieces(joueur.id, perte, "braquage"),
    };
  },
};
