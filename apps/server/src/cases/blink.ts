import { BLINKS_MAX } from "../moteur/blink-moteur.js";
import type { ModuleCase } from "./contrat.js";

/**
 * Case du Blink : le Blink occupe un emplacement (une case bleue) ; l’effet bleu est suspendu tant qu’il y est.
 * L’achat lui-même (question, débit, déplacement immédiat du Blink) est mené par le moteur à l’étape « blink » du tour du
 * joueur ; ce module ne traite que l’arrêt sur la case.
 */
export const caseBlink: ModuleCase = {
  id: "blink",
  nomAffiche: "Case du Blink",
  couleurTravail: "jaune",
  declencheur: "passage",
  poids: "petit",
  dureeSceneSecondes: 5,
  resoudre({ api, joueur }) {
    if (joueur.tour.acheteurBlink) return;
    if (joueur.blinks >= BLINKS_MAX) api.message(`${joueur.pseudo} a déjà ${BLINKS_MAX}\u00a0Blinks, le maximum.`);
    else if (joueur.pieces >= api.prixBlink(joueur.id)) api.message(`${joueur.pseudo} laisse le Blink.`);
    else api.message(`${joueur.pseudo} n’a pas assez de pièces pour le Blink (${api.prixBlink(joueur.id)}).`);
  },
};
