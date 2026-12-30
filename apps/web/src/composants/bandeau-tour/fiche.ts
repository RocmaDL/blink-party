import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "BandeauTour",
  famille: "joueurs",
  role: "À qui c’est de jouer, en haut de l’écran d’un mini-jeu : sur chaque téléphone, du début à la fin ; à la télé, quand un joueur joue seul.",
  surfaces: ["tele", "telephone"],
  variantes: {
    tour: "Un seul joueur joue. Télé : « Au tour de Léa » sur sa couleur. Téléphone : « À toi ! » avec `moi`, sinon « Au tour de Léa ».",
    tous: "Tout le monde joue en même temps. Télé : `consigne` en grand, et avec `joueurs` et `faits` les pions qu’on attend. Sans `joueurs`, un compte anonyme (un vote). Téléphone : `moi` reste vrai tant que ce joueur n’a pas répondu.",
    attente: "Au téléphone, quand personne n’a rien à faire : `consigne` dit ce qui se passe. Sur la télé, s’en passer : un bandeau y veut dire « à vous ».",
  },
  etats: ["repos", "à moi", "tout le monde a répondu"],
  pasPour: "Le nom du mini-jeu ou la question posée (BlocTitre). Qui a répondu, quand l’équipe est déjà debout en bas de l’écran (Colline) : ne pas le dire deux fois.",
  motsCles: ["bandeau", "tour de jeu", "à toi", "au tour de"],
};
