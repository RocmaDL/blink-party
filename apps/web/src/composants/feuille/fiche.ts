import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Feuille",
  famille: "structure",
  role: "La modale du téléphone : une feuille qui monte du bas, avec l’astre de la personne dont on parle. Elle suit le doigt et se ferme d’un geste, sur le voile ou avec Échap. À poser dans `Presence` pour qu’elle joue sa sortie.",
  surfaces: ["telephone"],
  variantes: {
    simple: "Une question ou quelques réglages : la feuille a la hauteur de son contenu.",
    haute: "Une liste longue : la feuille monte presque jusqu’en haut et son contenu défile.",
  },
  etats: ["ouverture", "tenue", "fermeture"],
  pasPour: "Ce que le jeu demande à son tour (DemandeAction). Un retour qui s’efface seul (Annonce).",
  motsCles: ["feuille", "modale", "dialogue", "confirmation", "tiroir"],
};
