import { liste, nPieces, nombre, type ModuleEvenement } from "./contrat.js";
import { auQuartier, casesDuQuartier, positions, quartierDe, quartiers, quartiersAtteignables } from "./zones.js";

/**
 * Danger annoncé un tour à l’avance. Le quartier visé est à portée d’un joueur au moins, et personne n’est condamné
 * d’avance : chaque pion a au moins une façon de finir le tour ailleurs.
 */
export const grandArrosage: ModuleEvenement = {
  id: "grand_arrosage",
  nom: "Grand arrosage",
  dureeTours: 2,
  danger: true,
  preparer(ctx) {
    const pions = positions(ctx).map((c) => quartiersAtteignables(ctx, c));
    const possibles = quartiers(ctx.api.plateau)
      .map((q) => ({ q, n: pions.filter((s) => s.has(q)).length }))
      .filter(({ q, n }) => n > 0 && pions.every((s) => !s.has(q) || s.size > 1));
    if (possibles.length === 0) return null;
    const mieux = Math.max(...possibles.map((x) => x.n));
    const quartier = ctx.api.rng.choisir(possibles.filter((x) => x.n === mieux)).q;
    return { quartier, cases: casesDuQuartier(ctx.api.plateau, quartier) };
  },
  texte: (ctx, c) =>
    `Au prochain tour, l’eau monte ${auQuartier(c.quartier)}. Sur\u00a0place : ${nPieces(nombre(ctx.params, "perte"))} de moins. Ailleurs : ${nombre(ctx.params, "gain")} de plus.`,
  rappel: (_ctx, c) => `l’eau monte ${auQuartier(c.quartier)} au prochain tour`,
  frapper({ api, params }, e) {
    const dedans = api.actifs().filter((j) => j.position !== null && quartierDe(api.plateau, j.position) === e.quartier);
    const noms = liste(dedans.map((j) => j.pseudo));
    return {
      texte: `L’eau monte ${auQuartier(e.quartier)} : ${dedans.length === 0 ? "il n’y a personne" : `${noms} ${dedans.length > 1 ? "sont" : "est"} sur place`}.`,
      joueurs: dedans.map((j) => j.id),
      appliquer() {
        for (const j of api.actifs()) {
          if (dedans.includes(j)) api.perdrePieces(j.id, nombre(params, "perte"), "grand arrosage");
          else api.gagnerPieces(j.id, nombre(params, "gain"), "grand arrosage");
        }
      },
    };
  },
};
