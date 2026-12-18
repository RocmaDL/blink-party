import type { ModuleObjet } from "./contrat.js";

export const cleNavette: ModuleObjet = {
  id: "cle_navette",
  nom: "Clé de navette",
  description: "Les 3 navettes sont ouvertes pour ce joueur ce tour.",
  couche: 3,
  cible: "aucune",
  appliquer: ({ api, utilisateur }) => {
    api.modif(utilisateur.id).cleNavette = true;
  },
  effet: ({ utilisateur }) => `${utilisateur.pseudo} ouvre toutes les navettes.`,
};
