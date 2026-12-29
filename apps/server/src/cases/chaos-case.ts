import type { ApiEffets } from "../moteur/api.js";
import type { ReglagesChaos } from "../moteur/reglages.js";
import type { JoueurEtat } from "../moteur/types.js";
import type { ModuleCase } from "./contrat.js";
import type { ContexteChaos, ModuleChaos } from "./chaos/contrat.js";
import { REGISTRE_CHAOS, declencherChaos } from "./chaos/index.js";

/**
 * Tirage en deux temps : bon ou mauvais d’abord, dans la proportion des poids de reglages.json (70 / 30 ; ×1,4 et ×0,6 en
 * rattrapage), puis l’événement parmi ceux qui ont un sens maintenant. Un événement impossible ne change donc pas la
 * proportion. Jamais deux mauvais de suite pour un même joueur.
 */
function tirer(api: ApiEffets, joueur: JoueurEtat): { module: ModuleChaos; ctx: ContexteChaos } | null {
  const { chaos, rattrapage } = api.reglages;
  const aide = api.estEnRattrapage(joueur.id);
  const poidsDuCamp = (bon: boolean): number =>
    chaos.reduce((t, c) => t + (c.bon === bon ? c.poids : 0), 0) * (aide ? (bon ? rattrapage.chaos_bon_x : rattrapage.chaos_mauvais_x) : 1);
  const possibles = chaos.flatMap((params: ReglagesChaos) => {
    const module = REGISTRE_CHAOS.get(params.id);
    const ctx = { api, joueur, params };
    return module && params.poids > 0 && module.possible?.(ctx) !== false ? [{ module, ctx }] : [];
  });
  const bons = possibles.filter((x) => x.module.bon);
  const mauvais = possibles.filter((x) => !x.module.bon);
  if (possibles.length === 0) return null;
  let bon = mauvais.length === 0 || (joueur.chaos?.dernierMauvais === true && bons.length > 0);
  if (!bon && bons.length > 0) bon = api.rng.suivant() * (poidsDuCamp(true) + poidsDuCamp(false)) < poidsDuCamp(true);
  return api.rng.pondere(bon ? bons : mauvais, (x) => x.ctx.params.poids);
}

export const caseChaos: ModuleCase = {
  id: "chaos",
  nomAffiche: "Case Chaos",
  couleurTravail: "rouge",
  declencheur: "arret",
  poids: "gros",
  dureeSceneSecondes: 6,
  resoudre({ api, joueur }) {
    joueur.stats.chaosVisites += 1;
    const tirage = tirer(api, joueur);
    if (tirage) declencherChaos(tirage.module, tirage.ctx);
  },
};
