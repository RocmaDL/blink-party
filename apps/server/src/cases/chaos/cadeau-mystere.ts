import { nPieces } from "../../attractions/contrat.js";
import { nombre, type ModuleChaos } from "./contrat.js";

/** L’objet reste secret : la phrase ne le nomme pas. Au dernier tour, il ne servirait plus. */
export const cadeauMystere: ModuleChaos = {
  id: "cadeau_mystere",
  nom: "Colis mystère",
  bon: true,
  possible: ({ api }) => !api.dernierTour,
  preparer({ api, joueur, params }) {
    const max = api.reglages.inventaire_max;
    const gain = nombre(params, "pieces_si_plein");
    const plein = joueur.inventaire.length >= max;
    return {
      description: plein ? `${joueur.pseudo} a déjà ${max}\u00a0objets et gagne ${nPieces(gain)}.` : `${joueur.pseudo} reçoit un objet surprise.`,
      appliquer: () => {
        if (plein || api.donnerObjetGratuit(joueur.id, "chaos") === null) api.gagnerPieces(joueur.id, gain, "colis (sac plein)");
      },
    };
  },
};
