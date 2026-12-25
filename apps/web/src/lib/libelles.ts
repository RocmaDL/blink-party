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
  /** Ce que l’objet fait, en une phrase, comme le serveur l’applique (`apps/server/src/objets/`). */
  effet: string;
  /** La même chose en 16 caractères au plus : texte de l’étal de la télé, repris là où la place manque. */
  court: string;
  /** Vrai si le serveur demande un joueur à viser (`cible: "joueur"` dans le module de l’objet). */
  cible: boolean;
}

/** Les nombres (6 pièces, 5 pièces, 3 à 6 cases) viennent du serveur : `libelles.test.ts` vérifie qu’ils restent justes. */
export const OBJET: Record<IdObjet, InfoObjet> = {
  de_double: { nom: "Dé double", effet: "Lance deux dés et avance de leur somme.", court: "Lance deux dés", cible: false },
  de_choisi: { nom: "Dé choisi", effet: "Choisis la valeur de ton dé, de 1 à 6.", court: "Choisis ton dé", cible: false },
  demi_tour: { nom: "Demi-tour", effet: "Ce tour-ci, avance dans l’autre sens.", court: "Pars en arrière", cible: false },
  cle_navette: { nom: "Clé de navette", effet: "Ce tour-ci, les trois navettes s’ouvrent pour toi.", court: "Ouvre 3 navettes", cible: false },
  main_baladeuse: { nom: "Main baladeuse", effet: "Chipe 6 pièces au joueur de ton choix.", court: "Chipe 6 pièces", cible: true },
  ancre: { nom: "Ancre", effet: "Divise par deux le prochain déplacement d’un joueur.", court: "Freine un rival", cible: true },
  peau_de_banane: { nom: "Peau de banane", effet: "Piège 3 à 6 cases devant un joueur. Qui s’y arrête perd 5 pièces.", court: "Piège une case", cible: true },
  echangeur: { nom: "Échangeur de places", effet: "Échange ta place avec un joueur.", court: "Échange 2 places", cible: true },
  bouclier: { nom: "Bouclier", effet: "Pare le premier objet qui te vise, jusqu’à ton prochain tour.", court: "Pare un objet", cible: false },
  graine: { nom: "Graine", effet: "Plante-la avant ton dé, sur du bleu ou du rouge. Péage\u00A0: 5\u00A0pièces.", court: "Plante un péage", cible: false },
};

/** Le nombre de titres tirés dépend du nombre de joueurs (`bonus_fin.categories_tirees`) : la phrase n’en donne aucun. */
export const REGLE_FILANTS = "À la fin, plusieurs titres tirés au sort donnent un Blink à leur premier. Un seul par joueur.";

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
