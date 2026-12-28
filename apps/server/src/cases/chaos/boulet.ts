import type { ModuleChaos } from "./contrat.js";

/** Même règle que l’Ancre (objets/ancre.ts) : elle attend le prochain dé du joueur, qui l’use. */
export const boulet: ModuleChaos = {
  id: "boulet",
  nom: "Boulet",
  bon: false,
  possible: ({ api }) => !api.dernierTour,
  preparer: ({ joueur }) => ({
    description: `Un boulet pour ${joueur.pseudo}\u00a0: son prochain dé est divisé par deux.`,
    appliquer: () => {
      joueur.tour.modif.ancre = true;
    },
  }),
};
