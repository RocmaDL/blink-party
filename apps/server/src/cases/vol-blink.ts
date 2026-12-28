import type { ModuleCase } from "./contrat.js";

/**
 * Vol de Blink, règle d’avant la Pie : ne sert plus que si les attractions sont coupées (`attractions.actif`). Avec elles,
 * cette case est la Pie (src/attractions/pie.ts) et n’a pas d’effet propre. Si le joueur en tête a strictement plus de Blinks que lui (et au moins 1) et n’est pas protégé,
 * il lui en vole un ; sinon +3 pièces de consolation. La victime est protégée 2 tours.
 */
export const caseVolBlink: ModuleCase = {
  id: "vol_blink",
  nomAffiche: "Vol de Blink",
  couleurTravail: "gris foncé",
  declencheur: "arret",
  poids: "gros",
  dureeSceneSecondes: 12,
  resoudre({ api, joueur }) {
    const r = api.reglages.cases.vol_blink;
    if (!r.actif || api.reglages.attractions.actif) return;
    const tete = api.classement()[0];
    if (tete && tete.id !== joueur.id && tete.blinks > joueur.blinks && tete.blinks >= 1 && tete.immuniteVol <= 0) {
      api.transfererBlink(tete.id, joueur.id);
      tete.immuniteVol = r.immunite_tours;
      api.scene("vol_blink", 12_000, { voleurId: joueur.id, victimeId: tete.id });
    } else {
      api.gagnerPieces(joueur.id, api.reglages.cases.cadeau_pieces_si_plein, "lot de consolation");
    }
  },
};
