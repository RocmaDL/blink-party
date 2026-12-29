import type { ModuleChaos } from "./contrat.js";

/** Un tour de plus, une seule fois d’affilée. Le moteur le donne à la fin de ce tour-ci (`rejouerTour`, moteur/chaos-moteur.ts). */
export const rejoue: ModuleChaos = {
  id: "rejoue",
  nom: "Un tour de plus",
  bon: true,
  possible: ({ joueur }) => !joueur.chaos?.rejoue,
  preparer: ({ joueur }) => ({
    description: `${joueur.pseudo} rejoue tout de suite.`,
    appliquer: () => {
      joueur.tour.rejouera = true;
    },
  }),
};
