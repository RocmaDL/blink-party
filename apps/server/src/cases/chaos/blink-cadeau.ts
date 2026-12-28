import { BLINKS_MAX } from "../../moteur/blink-moteur.js";
import type { ModuleChaos } from "./contrat.js";

/** Très rare. Jamais au premier du classement, jamais au-delà du maximum. Un Blink offert ne compte pas comme un achat. */
export const blinkCadeau: ModuleChaos = {
  id: "blink_cadeau",
  nom: "Blink gratuit",
  bon: true,
  possible: ({ api, joueur }) => joueur.blinks < BLINKS_MAX && api.classement()[0]?.id !== joueur.id,
  preparer: ({ joueur }) => ({
    description: `Blink gratuit\u00a0! ${joueur.pseudo} en a maintenant ${joueur.blinks + 1}.`,
    appliquer: () => {
      joueur.blinks = Math.min(BLINKS_MAX, joueur.blinks + 1);
    },
  }),
};
