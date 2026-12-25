import { nPieces, nombre, type ModuleEvenement } from "./contrat.js";
import { auQuartier, casesDuQuartier, positions, quartiers, quartiersAtteignables } from "./zones.js";

/** Le quartier fleuri est atteignable, pendant ce tour, par la moitié des joueurs au moins (à défaut, par le plus grand nombre). */
export const floraison: ModuleEvenement = {
  id: "floraison",
  nom: "Floraison",
  dureeTours: 1,
  preparer(ctx) {
    const pions = positions(ctx).map((c) => quartiersAtteignables(ctx, c));
    const parQuartier = quartiers(ctx.api.plateau).map((q) => ({ q, n: pions.filter((s) => s.has(q)).length }));
    const mieux = Math.max(0, ...parQuartier.map((x) => x.n));
    if (mieux === 0) return null;
    const seuil = Math.min(mieux, Math.ceil(pions.length / 2));
    const quartier = ctx.api.rng.choisir(parQuartier.filter((x) => x.n >= seuil)).q;
    return { quartier, cases: casesDuQuartier(ctx.api.plateau, quartier), valeur: nombre(ctx.params, "pieces") };
  },
  texte: (ctx, c) => `Pendant ce tour, s’arrêter ${auQuartier(c.quartier)} rapporte ${nPieces(nombre(ctx.params, "pieces"))} de plus.`,
  rappel: (ctx, c) => `+${nombre(ctx.params, "pieces")} ${auQuartier(c.quartier)}`,
};
