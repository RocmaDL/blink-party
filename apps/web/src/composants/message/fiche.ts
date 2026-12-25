import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Message",
  famille: "message",
  role: "Un retour court juste après une action : trouvé, raté, problème de son.",
  surfaces: ["telephone", "tele"],
  variantes: {
    info: "Une information, ou une réussite partielle.",
    succes: "C’est bon.",
    erreur: "Ça n’a pas marché, et quoi faire. Lu tout de suite par les lecteurs d’écran.",
  },
  etats: ["arrivée"],
  pasPour: "L’erreur d’un champ (prop `erreur` de Champ). Un écran entier (EcranCentre).",
  motsCles: ["message", "retour", "toast", "notification"],
};
