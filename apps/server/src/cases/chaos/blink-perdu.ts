import type { ModuleChaos } from "./contrat.js";

/** Très rare. Jamais au dernier du classement. */
export const blinkPerdu: ModuleChaos = {
  id: "blink_perdu",
  nom: "Blink perdu",
  bon: false,
  possible: ({ api, joueur }) => joueur.blinks > 0 && api.classement().at(-1)?.id !== joueur.id,
  preparer({ joueur }) {
    const reste = joueur.blinks - 1;
    return {
      description: `${joueur.pseudo} perd un Blink. ${reste > 0 ? `Il lui en reste ${reste}.` : "C’était le seul."}`,
      appliquer: () => {
        joueur.blinks = Math.max(0, joueur.blinks - 1);
      },
    };
  },
};
