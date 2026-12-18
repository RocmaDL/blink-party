import type { ModuleObjet } from "./contrat.js";

export const bouclier: ModuleObjet = {
  id: "bouclier",
  nom: "Bouclier",
  description: "Annule le premier objet qui cible son porteur, jusqu’à son prochain tour.",
  couche: 1,
  cible: "aucune",
  appliquer: ({ api, utilisateur }) => {
    api.modif(utilisateur.id).bouclier = true;
  },
  effet: ({ utilisateur }) => `${utilisateur.pseudo} lève son bouclier.`,
};
