import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "BlocTitre",
  famille: "message",
  role: "Le texte principal d’un écran de télé : la question posée, puis la réponse révélée.",
  surfaces: ["tele"],
  variantes: {
    question: "Ce qu’on demande aux joueurs. Il est là dès le début, sans animation.",
    reponse: "Ce qu’il fallait trouver, en mots : un titre, une ville. Il arrive avec un rebond.",
    chiffre: "Ce qu’il fallait trouver, en un nombre.",
  },
  etats: ["repos", "arrivée"],
  pasPour: "Le nom du mini-jeu et sa règle : l’hôte les affiche. Le téléphone (EcranCentre).",
  motsCles: ["titre", "question", "revelation", "reponse"],
};
