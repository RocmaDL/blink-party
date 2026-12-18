import type { Astre, Couleur, IdObjet } from "@blink/shared";

export const NOM_ASTRE: Record<Astre, string> = {
  anneau: "Anneau",
  croissant: "Croissant",
  comete: "Comète",
  caillou: "Caillou",
  soleil: "Soleil",
  nuage: "Nuage",
  satellite: "Satellite",
  fusee: "Fusée",
};

export const NOM_COULEUR: Record<Couleur, string> = {
  tomate: "Tomate",
  ciel: "Ciel",
  pomme: "Pomme",
  lilas: "Lilas",
  mandarine: "Mandarine",
  lagon: "Lagon",
  rose: "Rose",
  lune: "Lune",
};

export interface InfoObjet {
  nom: string;
  effet: string;
  cible: boolean;
}

export const OBJET: Record<IdObjet, InfoObjet> = {
  de_double: { nom: "Dé double", effet: "Deux dés ce tour-ci", cible: false },
  de_choisi: { nom: "Dé choisi", effet: "Tu choisis la valeur du dé", cible: false },
  demi_tour: { nom: "Demi-tour", effet: "Tu avances à reculons", cible: false },
  cle_navette: { nom: "Clé de navette", effet: "Tu ouvres une navette", cible: false },
  main_baladeuse: { nom: "Main baladeuse", effet: "Tu chipes des pièces à quelqu’un", cible: true },
  ancre: { nom: "Ancre", effet: "Tu bloques le dé double d’un autre", cible: true },
  peau_de_banane: { nom: "Peau de banane", effet: "Tu poses un piège sur ta case", cible: false },
  echangeur: { nom: "Échangeur de places", effet: "Tu changes de place avec quelqu’un", cible: true },
  bouclier: { nom: "Bouclier", effet: "Tu te protèges ce tour-ci", cible: false },
};

export function nomObjet(id: string): string {
  return (OBJET as Record<string, InfoObjet | undefined>)[id]?.nom ?? id;
}

/** Texte d’un code d’erreur ou d’un effet inconnu : on l’affiche tel quel. */
export const LIBELLE_PHASE: Record<string, string> = {
  lobby: "Embarquement",
  annonce: "Annonce du tour",
  objets_de: "Objets et dé",
  revelation: "Révélation",
  route: "Choix de la route",
  deplacement: "Déplacement",
  blink: "Le Blink",
  resolution: "Les cases",
  station: "La Station",
  transition_mini_jeu: "Clin d’œil",
  mini_jeu: "Clin d’œil",
  recompenses: "Récompenses",
  bonus_fin: "Blinks filants",
  podium: "Classement final",
};
