import type { ContexteChaos, ModuleChaos } from "./contrat.js";

const depart = ({ api }: ContexteChaos): string | undefined => api.plateau.ids[0];

export const retourDepart: ModuleChaos = {
  id: "retour_depart",
  nom: "Retour au départ",
  bon: false,
  possible: (ctx) => ctx.joueur.position !== null && ctx.joueur.position !== depart(ctx),
  preparer(ctx) {
    const { api, joueur } = ctx;
    return {
      description: `${joueur.pseudo} retourne à la case départ.`,
      appliquer: () => api.deplacerPlusTard(joueur.id, depart(ctx) as string),
    };
  },
};
