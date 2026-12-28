import { nPieces, type ContexteEvenement, type ModuleEvenement } from "./contrat.js";

/** Une bleue en ce moment : le double au Crépuscule. */
const gainBleu = ({ api }: ContexteEvenement): number => api.reglages.cases.bleue * api.facteurDuSoir;

/** Effet lu par `resoudreCaseJoueur` : une case rouge paie comme une bleue. */
export const jourBleu: ModuleEvenement = {
  id: "jour_bleu",
  nom: "Jour de trêve",
  dureeTours: 1,
  preparer(ctx) {
    const cases = ctx.api.plateau.ids.filter((id) => ctx.api.plateau.type(id) === "rouge");
    return cases.length > 0 ? { cases, valeur: gainBleu(ctx) } : null;
  },
  texte: (ctx) => `Pendant ce tour, les cases rouges deviennent bleues : elles donnent ${nPieces(gainBleu(ctx))}.`,
  rappel: (ctx) => `+${gainBleu(ctx)} sur les cases rouges`,
};
