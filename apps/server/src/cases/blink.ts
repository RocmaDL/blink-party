import type { ModuleCase } from "./contrat.js";

/**
 * Case du Blink : le Blink occupe un emplacement (une case bleue) ; l’effet bleu est suspendu tant qu’il y est.
 * L’achat lui-même (passage, proposition de 8 s, débit, déplacement immédiat du Blink) est mené par le moteur
 * dans les étapes « deplacement » et « blink » du tour du joueur ; ce module ne traite que l’arrêt sur la case.
 */
export const caseBlink: ModuleCase = {
  id: "blink",
  nomAffiche: "Case du Blink",
  couleurTravail: "jaune",
  declencheur: "passage",
  poids: "petit",
  dureeSceneSecondes: 5,
  texteTele: ({ joueur }) => `${joueur.pseudo} n’a pas assez de pièces.`,
  resoudre({ api, joueur }) {
    if (!joueur.tour.acheteurBlink) {
      api.message(`${joueur.pseudo} n’a pas assez de pièces pour le Blink.`);
    }
  },
};
