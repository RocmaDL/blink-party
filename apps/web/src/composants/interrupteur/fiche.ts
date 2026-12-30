import type { Fiche } from "../types";

export const fiche: Fiche = {
  nom: "Interrupteur",
  famille: "saisie",
  role: "Allumer ou couper un réglage, avec effet immédiat : le son de la télé, l’introduction. Une paupière glisse dans sa course.",
  surfaces: ["telephone"],
  variantes: {},
  etats: ["allumé", "coupé", "appui"],
  pasPour: "Choisir entre deux réponses (Choix). Une action qui part une fois (Bouton).",
  motsCles: ["interrupteur", "switch", "allumer", "couper"],
};
