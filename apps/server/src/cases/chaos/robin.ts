import { nPieces } from "../../attractions/contrat.js";
import type { JoueurEtat } from "../../moteur/types.js";
import { aLAbri, nombre, type ContexteChaos, type ModuleChaos } from "./contrat.js";

/** Le premier du classement, s’il a de quoi payer et que rien ne le protège. */
function riche({ api, joueur }: ContexteChaos): JoueurEtat | null {
  const premier = api.classement()[0];
  return premier && premier.id !== joueur.id && premier.pieces > 0 && !aLAbri(api, premier) ? premier : null;
}

export const robin: ModuleChaos = {
  id: "robin",
  nom: "Robin des bois",
  bon: true,
  possible: (ctx) => riche(ctx) !== null,
  preparer(ctx) {
    const { api, joueur, params } = ctx;
    const premier = riche(ctx) as JoueurEtat;
    const montant = Math.min(premier.pieces, nombre(params, "pieces"));
    return {
      description: `${joueur.pseudo} prend ${nPieces(montant)} à ${premier.pseudo}, premier du classement.`,
      appliquer: () => void api.transfererPieces(premier.id, joueur.id, montant, "Robin des bois"),
    };
  },
};
