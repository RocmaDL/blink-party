import type { ModuleObjet } from "./contrat.js";

export const deChoisi: ModuleObjet = {
  id: "de_choisi",
  nom: "Dé choisi",
  description: "Remplace la valeur du dé par un nombre de 1 à 6 au choix.",
  couche: 3,
  cible: "aucune",
  valider: ({ api, valeur }) =>
    valeur !== null && Number.isInteger(valeur) && valeur >= 1 && valeur <= api.reglages.des.faces
      ? null
      : `Choisis une valeur entre 1 et ${api.reglages.des.faces}.`,
  appliquer: ({ api, utilisateur, valeur }) => {
    api.modif(utilisateur.id).deChoisi = valeur;
  },
  effet: ({ utilisateur }) => `${utilisateur.pseudo} choisit la valeur de son dé.`,
};
