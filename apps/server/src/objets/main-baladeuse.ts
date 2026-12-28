import type { ModuleObjet } from "./contrat.js";

export const mainBaladeuse: ModuleObjet = {
  id: "main_baladeuse",
  nom: "Main baladeuse",
  description: "Chipe 6 pièces au joueur choisi (ou ce qu’il a s’il en a moins).",
  couche: 2,
  cible: "joueur",
  appliquer: ({ api, utilisateur, cible }) => {
    if (!cible) return;
    const vol = api.reglages.objets["main_baladeuse"]?.vol ?? 6;
    api.transfererPieces(cible.id, utilisateur.id, vol, "main baladeuse");
  },
  effet: ({ utilisateur, cible }) => `${utilisateur.pseudo} fouille les poches de ${cible?.pseudo ?? "quelqu’un"}.`,
};
