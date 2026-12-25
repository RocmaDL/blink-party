import type { ModuleCase } from "./contrat.js";

/** La Citerne (C0) : s’arrêter pile dessus gagne tout ce qu’elle contient. Passer ne donne rien. */
export const caseCiterne: ModuleCase = {
  id: "citerne",
  nomAffiche: "La Citerne",
  couleurTravail: "bleu ciel",
  declencheur: "arret",
  poids: "gros",
  dureeSceneSecondes: 4.5,
  resoudre({ api, joueur }) {
    api.viderCiterne(joueur.id);
  },
};
