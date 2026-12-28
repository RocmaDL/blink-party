import type { ModuleObjet } from "./contrat.js";

export const peauDeBanane: ModuleObjet = {
  id: "peau_de_banane",
  nom: "Peau de banane",
  description: "Pose un piège 3 à 6 cases devant le joueur choisi : le premier qui s’y arrête perd 5 pièces.",
  couche: 2,
  cible: "joueur",
  // Le Bouclier protège de ce qui cible le porteur ; la banane vise une case, pas le joueur (contre-jeu : Assurance).
  bloqueParBouclier: false,
  appliquer: ({ api, utilisateur, cible }) => {
    if (!cible?.position) return;
    const distance = api.rng.entier(3, 6);
    const caseVisee = api.plateau.caseDevant(cible.position, distance, (l) => api.rng.choisir(l));
    api.poserPiege(utilisateur.id, caseVisee, api.reglages.objets["peau_de_banane"]?.duree_tours ?? 3);
  },
  effet: ({ utilisateur }) => `${utilisateur.pseudo} pose une peau de banane.`,
};
