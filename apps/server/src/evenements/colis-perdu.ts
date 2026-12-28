import { nPieces, nombre, type ModuleEvenement } from "./contrat.js";
import { auQuartier, positions, quartierDe } from "./zones.js";

/** Au-delà de cette distance, un joueur n’a presque aucune chance d’atteindre le colis en deux tours. */
const DISTANCE_COURSE = 10;

/** Le colis tombe là où le plus de joueurs peuvent courir, jamais sur un emplacement du Blink ni sous le nez d’un pion. */
export const colisPerdu: ModuleEvenement = {
  id: "colis_perdu",
  nom: "Colis perdu",
  dureeTours: 2,
  preparer(ctx) {
    const { plateau, rng } = ctx.api;
    const pions = positions(ctx);
    const min = nombre(ctx.params, "distance_min");
    const candidates = plateau
      .destinations()
      .filter((c) => plateau.type(c) === "bleue" && c !== ctx.api.caseBlink)
      .map((c) => ({ c, d: pions.map((p) => plateau.distance(p, c)) }))
      .filter(({ d }) => d.every((x) => x >= min))
      .map(({ c, d }) => ({ c, coureurs: d.filter((x) => x <= DISTANCE_COURSE).length }));
    const mieux = Math.max(0, ...candidates.map((x) => x.coureurs));
    if (mieux === 0) return null;
    const caseId = rng.choisir(candidates.filter((x) => x.coureurs === mieux)).c;
    const quartier = quartierDe(plateau, caseId);
    return { cases: [caseId], ...(quartier ? { quartier } : {}), valeur: nombre(ctx.params, "pieces") };
  },
  texte: (ctx, c) => `Un colis attend ${auQuartier(c.quartier)} : ${nPieces(nombre(ctx.params, "pieces"))} pour qui passe dessus en premier.`,
  rappel: (ctx, c) => `+${nombre(ctx.params, "pieces")} sur le colis, ${auQuartier(c.quartier)}`,
};
