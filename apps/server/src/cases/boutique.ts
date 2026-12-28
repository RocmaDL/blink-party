import type { ModuleCase } from "./contrat.js";

/** La Station (boutique) : passer devant ou s’y arrêter ouvre la fenêtre d’achat de 18 s (`achat_max` ; étape « station » du tour), traitée par le moteur à la fermeture. */
export const caseBoutique: ModuleCase = {
  id: "boutique",
  nomAffiche: "La Station",
  couleurTravail: "vert",
  declencheur: "passage",
  poids: "petit",
  dureeSceneSecondes: 0,
  resoudre({ api, joueur }) {
    api.ouvrirStation(joueur.id);
    api.message(`${joueur.pseudo} entre à la Station.`);
  },
};
