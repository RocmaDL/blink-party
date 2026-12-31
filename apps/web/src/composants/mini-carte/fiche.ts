import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "MiniCarte",
  famille: "media",
  role: "Le plateau vu de haut, avec les couleurs du sien (`decor`) : où sont les pions, le Blink, les attractions et les Pousses, quelles routes sont ouvertes, où mène chaque trajet et jusqu’où va le prochain dé.",
  surfaces: ["telephone"],
  variantes: {
    petite: "Les lieux et les pions en grand, le reste du chemin en perles : l’essentiel en un regard. Le choix par défaut.",
    grande: "Chaque case garde sa forme et son signe. Quand la carte prend l’écran.",
  },
  etats: ["repos", "joueur dont c’est le tour", "trajets à comparer", "trajet choisi", "quartiers à toucher", "quartier choisi", "case choisie", "appui"],
  pasPour: "Une carte à explorer du doigt (CartePlateau) ; une carte du monde ou une image (CadreMedia) ; l’ordre des joueurs (Classement, ListeJoueurs).",
  motsCles: ["mini-carte", "minicarte", "bifurcation", "trajet", "quartier", "attraction", "pousse"],
};
