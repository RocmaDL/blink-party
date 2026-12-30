import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Bouton",
  famille: "action",
  role: "Le bouton d’action : envoyer, valider, continuer. Il prend la couleur du joueur sur son téléphone.",
  surfaces: ["telephone", "tele"],
  variantes: {
    principal: "L’action de l’écran. Un seul par écran.",
    secondaire: "Une action possible mais pas attendue : annuler, passer.",
    blink: "Acheter un Blink, et rien d’autre : c’est le seul bouton jaune. Interdit dans un mini-jeu.",
  },
  etats: ["repos", "appui", "appel", "désactivé", "attente", "fait"],
  pasPour: "Choisir une réponse parmi plusieurs (Choix). Lancer le dé (disque du téléphone).",
  motsCles: ["bouton", "button", "envoyer", "valider"],
};
