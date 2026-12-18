import type { ReglagesChaos } from "../moteur/reglages.js";
import type { ModuleCase } from "./contrat.js";
import { REGISTRE_CHAOS } from "./chaos/index.js";

/** Case Chaos : tirage pondéré d’un événement (poids ×1,4 favorables et ×0,6 défavorables en rattrapage). */
export const caseChaos: ModuleCase = {
  id: "chaos",
  nomAffiche: "Case Chaos",
  couleurTravail: "violet",
  declencheur: "arret",
  poids: "petit",
  dureeSceneSecondes: 6,
  texteTele: ({ joueur }) => `${joueur.pseudo} tombe sur le Chaos.`,
  resoudre({ api, joueur }) {
    const r = api.reglages;
    const enRattrapage = api.estEnRattrapage(joueur.id);
    const candidats: ReglagesChaos[] = r.chaos.filter((c) => REGISTRE_CHAOS.has(c.id));
    const poids = (c: ReglagesChaos): number =>
      c.poids * (enRattrapage ? (c.bon ? r.rattrapage.chaos_bon_x : r.rattrapage.chaos_mauvais_x) : 1);
    const params = api.rng.pondere(candidats, poids);
    const module = REGISTRE_CHAOS.get(params.id);
    if (!module) return;
    joueur.stats.chaosVisites += 1;
    const description = module.resoudre({ api, joueur, params });
    api.evenement({
      type: "chaos",
      joueurId: joueur.id,
      evenementChaos: module.id,
      libelle: module.nom,
      description,
    });
  },
};
