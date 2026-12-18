import type { ModuleObjet } from "./contrat.js";

export const echangeur: ModuleObjet = {
  id: "echangeur",
  nom: "Échangeur de places",
  description: "Échange ta position avec celle d’un joueur choisi.",
  couche: 2,
  cible: "joueur",
  appliquer: ({ api, utilisateur, cible }) => {
    if (cible) api.echangerPositions(utilisateur.id, cible.id);
  },
  effet: ({ utilisateur, cible }) => `${utilisateur.pseudo} échange sa place avec ${cible?.pseudo ?? "quelqu’un"}.`,
};
