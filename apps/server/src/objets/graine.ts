import { REGLAGES } from "../moteur/reglages.js";
import type { ModuleObjet } from "./contrat.js";

/** Vendue à la Serre seulement (`hors_station` dans reglages.json), jamais offerte. */
export const graine: ModuleObjet = {
  id: "graine",
  nom: "Graine",
  description: `Plante une Pousse sur ta case, bleue ou rouge : qui passe dessus te verse ${REGLAGES.attractions.pousses.peage} pièces.`,
  couche: 4,
  cible: "aucune",
  jouable: ({ api, utilisateur }) => api.empechementPousse(utilisateur.position),
  appliquer: ({ api, utilisateur }) => {
    if (utilisateur.position) api.planterPousse(utilisateur.id, utilisateur.position);
  },
  effet: ({ utilisateur }) => `${utilisateur.pseudo} plante une Pousse.`,
};
