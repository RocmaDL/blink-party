import type { ModuleCase } from "./contrat.js";

/** La Station (boutique) : passer devant ou s’y arrêter la propose (étape « halte ») ; le joueur qui entre achète sans délai (étape « station »), et ses achats sont réglés par le moteur à la fermeture. */
export const caseBoutique: ModuleCase = {
  id: "boutique",
  nomAffiche: "La boutique",
  couleurTravail: "vert",
  declencheur: "passage",
  poids: "petit",
  dureeSceneSecondes: 0,
  resoudre({ api, joueur }) {
    api.ouvrirStation(joueur.id);
    api.message(`${joueur.pseudo} entre à la boutique.`);
  },
};
