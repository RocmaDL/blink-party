import type { IdCase } from "@blink/shared";
import { nombre, type ContexteChaos, type ModuleChaos } from "./contrat.js";

/** Tant de cases avant le Blink, en remontant la route principale : il reste à marcher, jamais dessus. */
const arrivee = ({ api, params }: ContexteChaos): IdCase => api.plateau.reculerSurAnneau(api.caseBlink, nombre(params, "cases"));

export const teleportBlink: ModuleChaos = {
  id: "teleport_blink",
  nom: "Droit au Blink",
  bon: true,
  possible: (ctx) => ctx.joueur.position !== null && ![ctx.joueur.position, ctx.api.caseBlink].includes(arrivee(ctx)),
  preparer(ctx) {
    const { api, joueur, params } = ctx;
    const vers = arrivee(ctx);
    return {
      description: `${joueur.pseudo} réapparaît ${nombre(params, "cases")}\u00a0cases avant le Blink.`,
      appliquer: () => api.deplacerPlusTard(joueur.id, vers),
    };
  },
};
