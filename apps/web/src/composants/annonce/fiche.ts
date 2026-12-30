import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Annonce",
  famille: "message",
  role: "Ce qui se dit une fois, en grand, puis s’en va : elle s’ouvre comme un œil et se referme. À poser dans `Presence` pour qu’elle joue sa fermeture.",
  surfaces: ["telephone", "tele"],
  variantes: {
    mot: "Une pastille blanche avec quelques mots, en haut de la télé ou d’un jeu du téléphone : « Image : moyenne », « Crayon usé ».",
    lentille: "Télé : un œil à la couleur d’un joueur traverse la scène, par-dessus ce qui se joue.",
    carton: "Télé : tout l’écran annonce la suite, un jeu ou un moment, avec l’équipe qui passe la tête en bas. L’écran qui le suit la garde à sa place avec `Tetes`.",
  },
  etats: ["ouverture", "lecture", "fermeture"],
  pasPour: "Un message qui reste près d’un champ (Message). Une question (Feuille).",
  motsCles: ["annonce", "toast", "lentille", "carton", "notification"],
};
