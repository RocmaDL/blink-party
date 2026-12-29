import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "ListeJoueurs",
  famille: "joueurs",
  role: "Où en est chaque joueur pendant une manche : qui a répondu, qui cherche, ce que chacun vient de gagner.",
  surfaces: ["tele", "telephone"],
  variantes: {
    cartes: "Une rangée par joueur, bien lisible. Le choix par défaut, jusqu’à huit joueurs en hauteur sur la télé. Un état et des pastilles sur la même ligne : ajouter `chargee`.",
    compacte: "Sans fond, plus serrée. À côté d’une grande image ou d’une carte.",
    rangee: "Les pions seuls, côte à côte, avec une coche. Quand l’image doit garder toute la place.",
  },
  etats: ["repos", "partiel", "fait", "déconnecté"],
  pasPour: "Le résultat final avec les rangs (Classement).",
  motsCles: ["liste de joueurs", "joueurs", "reponses", "repondus"],
};
