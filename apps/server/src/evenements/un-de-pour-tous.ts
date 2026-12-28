import { nombre, type ModuleEvenement } from "./contrat.js";

/** Le dé est lancé une fois, à l’annonce, et lu par `lancerDeTour`. Dé choisi et Dé double restent utiles. */
export const unDePourTous: ModuleEvenement = {
  id: "un_de_pour_tous",
  nom: "Un dé pour tous",
  dureeTours: 1,
  preparer: (ctx) => ({ valeur: ctx.api.rng.entier(nombre(ctx.params, "valeur_min"), ctx.api.reglages.des.faces) }),
  texte: (_ctx, c) => `Un seul dé pour ce tour : tout le monde avance de ${c.valeur ?? 1} case${(c.valeur ?? 1) > 1 ? "s" : ""}.`,
  rappel: (_ctx, c) => `${c.valeur ?? 1} cases pour tout le monde`,
};
