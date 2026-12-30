import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Colline",
  famille: "joueurs",
  role: "L’équipe debout au bas de la télé : chaque pion à sa place, les yeux sur ce qui se passe. Celui qui a joué se dresse d’un bond et garde une coche. À la révélation, un mot au-dessus de chacun (« +300 ») et son humeur. Avec `sommet`, la colline monte et porte ce que tous regardent.",
  surfaces: ["tele"],
  variantes: {},
  etats: ["attend", "a joué", "a gagné des points", "écoute de la musique", "en orbite"],
  pasPour: "Un classement (Classement). Plus de six signes par joueur (ListeJoueurs). Un écran déjà plein jusqu’en bas (BandeauTour et ses points).",
  motsCles: ["colline", "equipe", "public", "qui a repondu"],
};
