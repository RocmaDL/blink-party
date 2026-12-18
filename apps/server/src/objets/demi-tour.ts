import type { ModuleObjet } from "./contrat.js";

export const demiTour: ModuleObjet = {
  id: "demi_tour",
  nom: "Demi-tour",
  description: "Le pion avance cette fois dans le sens inverse du sens normal.",
  couche: 3,
  cible: "aucune",
  appliquer: ({ api, utilisateur }) => {
    api.modif(utilisateur.id).demiTour = true;
  },
  effet: ({ utilisateur }) => `${utilisateur.pseudo} fait demi-tour.`,
};
