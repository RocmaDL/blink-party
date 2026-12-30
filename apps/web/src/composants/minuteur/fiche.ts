import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Minuteur",
  famille: "temps",
  role: "Le temps qui reste avant la fin d’une manche, à l’heure du serveur.",
  surfaces: ["telephone", "tele"],
  variantes: {
    barre: "Une barre qui se vide. Le choix par défaut : elle se lit sans quitter le jeu des yeux.",
    chiffre: "Les secondes dans un œil dont la paupière descend. Pour une manche dont la durée compte dans la stratégie, ou les dix dernières secondes (`discret`).",
  },
  etats: ["repos", "fin proche", "caché (discret, plus de 10 s)"],
  pasPour: "Le compte à rebours du haut de la télé : l’hôte du mini-jeu l’affiche déjà.",
  motsCles: ["minuteur", "chrono", "timer", "rebours"],
};
