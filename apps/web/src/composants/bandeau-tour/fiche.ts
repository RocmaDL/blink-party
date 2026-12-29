import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "BandeauTour",
  famille: "joueurs",
  role: "À qui c’est de jouer, en haut de l’écran d’un mini-jeu, du début à la fin : à la télé comme sur chaque téléphone.",
  surfaces: ["tele", "telephone"],
  variantes: {
    tour: "Un seul joueur joue. Télé : « Au tour de Léa » sur sa couleur. Téléphone : « À toi ! » avec `moi`, sinon « Au tour de Léa ».",
    tous: "Tout le monde joue en même temps, avec le compte des réponses. Au téléphone, `moi` reste vrai tant que ce joueur n’a pas répondu.",
    attente: "Personne ne joue : une révélation, un résultat. `consigne` dit ce qui se passe.",
  },
  etats: ["repos", "à moi", "tout le monde a répondu"],
  pasPour: "Le nom du mini-jeu ou la question posée (BlocTitre). La liste de ceux qui ont répondu, avec leurs noms (ListeJoueurs).",
  motsCles: ["bandeau", "tour de jeu", "à toi", "au tour de"],
};
