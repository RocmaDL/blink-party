import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "PionJoueur",
  famille: "joueurs",
  role: "Un joueur reconnaissable d’un coup d’œil : son astre à sa couleur, avec son pseudo et une coche quand il a joué.",
  surfaces: ["tele", "telephone"],
  variantes: {
    seul: "L’astre seul ; le pseudo est lu par les lecteurs d’écran. Pour une rangée « qui a joué ».",
    pastille: "Astre et pseudo dans une pastille de sa couleur. Pour montrer du doigt un joueur.",
    colonne: "Astre au-dessus du pseudo. Pour une grille ou un podium.",
  },
  etats: ["repos", "coché", "déconnecté"],
  pasPour: "Une liste de joueurs avec un état ou un score (ListeJoueurs, Classement).",
  motsCles: ["pion", "astre", "avatar", "pseudo"],
};
