import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "EcranCentre",
  famille: "message",
  role: "Un écran entier sans rien à faire : l’introduction du jeu, « Réponse envoyée », le rang final, une panne.",
  surfaces: ["telephone", "tele"],
  variantes: {
    intro: "Avant de jouer : le grand pion, le nom du jeu, la règle en une phrase.",
    envoye: "La réponse est partie : le pion saute, on relit ce qu’on a envoyé. Se pose aussi au milieu d’un Gabarit.",
    resultat: "Un verdict ou un rang, en géant.",
  },
  etats: ["repos", "perte"],
  pasPour: "Une réponse à donner (Gabarit, DemandeAction). Un message court au-dessus d’un champ (Message).",
  motsCles: ["reponse envoyee", "intro", "attente", "rang", "verdict"],
};
