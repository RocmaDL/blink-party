import type { ModuleChaos } from "./contrat.js";

export const blinkSenvole: ModuleChaos = {
  id: "blink_senvole",
  nom: "Blink qui s’envole",
  bon: false,
  gros: true,
  dureeSceneSecondes: 6,
  resoudre({ api }) {
    api.envolerBlink();
    return "Il se pose ailleurs sur le plateau.";
  },
};
