import { nPieces } from "../../attractions/contrat.js";
import type { JoueurEtat } from "../../moteur/types.js";
import { aLAbri, type ContexteChaos, type ModuleChaos } from "./contrat.js";

/** Ceux avec qui l’échange change quelque chose, et que rien ne protège. */
const partenaires = ({ api, joueur }: ContexteChaos): JoueurEtat[] => api.actifs().filter((j) => j.id !== joueur.id && j.pieces !== joueur.pieces && !aLAbri(api, j));

export const trocTotal: ModuleChaos = {
  id: "troc_total",
  nom: "Troc total",
  bon: false,
  possible: (ctx) => partenaires(ctx).length > 0,
  preparer(ctx) {
    const { api, joueur } = ctx;
    const autre = api.rng.choisir(partenaires(ctx));
    const delta = autre.pieces - joueur.pieces;
    return {
      description: `${joueur.pseudo} et ${autre.pseudo} échangent tout\u00a0: ${joueur.pseudo} passe de ${joueur.pieces} à ${nPieces(autre.pieces)}.`,
      appliquer: () => {
        api.scene("echange_pieces", 4000, { joueurId: joueur.id, autreId: autre.id, delta });
        if (delta > 0) api.transfererPieces(autre.id, joueur.id, delta, "troc total");
        else api.transfererPieces(joueur.id, autre.id, -delta, "troc total");
      },
    };
  },
};
