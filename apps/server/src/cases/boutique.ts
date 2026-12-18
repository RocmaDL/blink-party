import type { ModuleCase } from "./contrat.js";

/** La Station (boutique) : l’arrêt ouvre la fenêtre d’achat de 8 s (étape « station » du tour), traitée par le moteur à la fermeture. */
export const caseBoutique: ModuleCase = {
  id: "boutique",
  nomAffiche: "La Station",
  couleurTravail: "vert",
  declencheur: "arret",
  poids: "petit",
  dureeSceneSecondes: 0,
  texteTele: ({ joueur }) => `${joueur.pseudo} entre à la Station.`,
  resoudre({ api, joueur }) {
    api.ouvrirStation(joueur.id);
    api.message(`${joueur.pseudo} entre à la Station.`);
  },
};
