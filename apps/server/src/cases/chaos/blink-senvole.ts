import type { ModuleChaos } from "./contrat.js";

export const blinkSenvole: ModuleChaos = {
  id: "blink_senvole",
  nom: "Blink qui s’envole",
  bon: false,
  preparer: ({ api, joueur }) => ({
    description: `${joueur.pseudo} fait fuir le Blink\u00a0: il se pose ailleurs.`,
    appliquer: () => api.envolerBlink(),
  }),
};
