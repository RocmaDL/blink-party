import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Choix",
  famille: "saisie",
  role: "Une réponse à prendre parmi quelques-unes : une durée, un mode, une réponse de quiz.",
  surfaces: ["telephone"],
  variantes: {
    rangee: "Des options très courtes côte à côte : 15, 30, 45 min.",
    cartes: "Deux colonnes, avec une précision sous chaque option.",
    reponses: "Des réponses de quiz, une par ligne, avec leur lettre.",
    vignettes: "Des images à reconnaître, avec leur numéro dans le coin. Elles remplissent la hauteur donnée : huit au plus. Avec `remplir` à « contenir », elles se montrent en entier, sans être rognées (un drapeau carré).",
  },
  etats: ["repos", "appui", "choisie", "désactivée", "verrouillée"],
  pasPour: "Plus de six options, huit en vignettes (liste de Ligne). Une action immédiate (Bouton).",
  motsCles: ["choix", "option", "qcm", "quiz", "segment", "vignette"],
};
