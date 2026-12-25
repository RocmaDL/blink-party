import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Champ",
  famille: "saisie",
  role: "Un champ à remplir au clavier du téléphone, avec son étiquette, son aide et son message d’erreur.",
  surfaces: ["telephone"],
  variantes: {
    texte: "Un mot, un titre, un pseudo.",
    nombre: "Un nombre à deviner : clavier numérique, chiffres géants, tout le reste est filtré.",
  },
  etats: ["repos", "saisie", "désactivé", "erreur"],
  pasPour: "Une réponse à choisir dans une liste (Choix). Rien à saisir sur la télé.",
  motsCles: ["champ", "saisie", "input", "formulaire"],
};
