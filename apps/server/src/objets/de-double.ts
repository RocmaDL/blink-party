import type { ModuleObjet } from "./contrat.js";

export const deDouble: ModuleObjet = {
  id: "de_double",
  nom: "Dé double",
  description: "Lance un second dé : le déplacement est la somme des deux.",
  couche: 3,
  cible: "aucune",
  appliquer: ({ api, utilisateur }) => {
    api.modif(utilisateur.id).deDouble = true;
  },
  effet: ({ utilisateur }) => `${utilisateur.pseudo} lance un second dé.`,
};
