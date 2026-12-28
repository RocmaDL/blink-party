import type { ContexteChaos, ModuleChaos } from "./contrat.js";

const total = ({ api }: ContexteChaos): number => api.actifs().reduce((n, j) => n + j.inventaire.length, 0);

/** Tous les sacs se vident. Un Bouclier déjà levé, une Ancre déjà jetée continuent : ce ne sont plus des objets. */
export const purge: ModuleChaos = {
  id: "purge",
  nom: "La grande purge",
  bon: false,
  possible: (ctx) => total(ctx) > 0,
  preparer(ctx) {
    const { api, joueur } = ctx;
    const n = total(ctx);
    return {
      description: `${joueur.pseudo} déclenche la purge\u00a0: ${n > 1 ? `les ${n}\u00a0objets de la table disparaissent` : "le seul objet de la table disparaît"}.`,
      appliquer: () => {
        for (const j of api.actifs()) j.inventaire = [];
      },
    };
  },
};
