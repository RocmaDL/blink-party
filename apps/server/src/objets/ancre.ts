import type { ModuleObjet } from "./contrat.js";

export const ancre: ModuleObjet = {
  id: "ancre",
  nom: "Ancre",
  description: "Divise par 2 (arrondi au supérieur) le déplacement de la cible.",
  couche: 2,
  cible: "joueur",
  appliquer: ({ api, cible }) => {
    if (cible) api.modif(cible.id).ancre = true;
  },
  effet: ({ utilisateur, cible }) => `${utilisateur.pseudo} jette l’ancre sur ${cible?.pseudo ?? "quelqu’un"}.`,
};
