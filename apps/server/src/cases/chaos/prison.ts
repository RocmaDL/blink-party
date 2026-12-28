import type { ModuleChaos } from "./contrat.js";

/** Le tour sauté l’est par le moteur (`sauterPrisonnier`, moteur/chaos-moteur.ts). */
export const prison: ModuleChaos = {
  id: "prison",
  nom: "Prison",
  bon: false,
  possible: ({ api }) => !api.dernierTour,
  preparer: ({ joueur }) => ({
    description: `${joueur.pseudo} file en prison et passera son prochain tour.`,
    appliquer: () => {
      joueur.chaos = { ...joueur.chaos, prison: true };
    },
  }),
};
