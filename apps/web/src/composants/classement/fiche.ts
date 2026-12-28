import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Classement",
  famille: "joueurs",
  role: "Le résultat d’un mini-jeu, du premier au dernier : rang, joueur, explication et score.",
  surfaces: ["tele", "telephone"],
  variantes: {
    insere: "La liste seule, à poser dans Colonnes ou au téléphone.",
    ecran: "Tout l’écran final de la télé : la liste au centre, une ligne au-dessus et une au-dessous si besoin.",
  },
  etats: ["arrivée", "premier", "le mien"],
  pasPour: "L’état des joueurs pendant une manche (ListeJoueurs). Le classement général du plateau, dessiné par Godot.",
  motsCles: ["classement", "podium", "resultats", "scores"],
};
