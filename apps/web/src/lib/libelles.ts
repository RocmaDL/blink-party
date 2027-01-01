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
  soucoupe: "Soucoupe",
  ballon: "Ballon",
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
  canard: "Canard",
  caramel: "Caramel",
};

export interface InfoObjet {
  nom: string;
  /** À quoi ça sert, en 12 mots au plus, comme le serveur l’applique (`apps/server/src/objets/`). */
  effet: string;
  /** Quand le jouer : un conseil d’ami, en une phrase. */
  quand: string;
  /** L’effet en 16 caractères au plus : texte de l’étal de la télé, repris là où la place manque. */
  court: string;
  /** Vrai si le serveur demande un joueur à viser (`cible: "joueur"` dans le module de l’objet). */
  cible: boolean;
}

/** Les nombres (6 pièces, 5 pièces, 3 à 6 cases) viennent du serveur : `libelles.test.ts` vérifie qu’ils restent justes. */
export const OBJET: Record<IdObjet, InfoObjet> = {
  de_double: { nom: "Dé double", effet: "Lance deux dés et avance de leur somme.", quand: "Quand le Blink est loin devant toi.", court: "Lance deux dés", cible: false },
  de_choisi: { nom: "Dé choisi", effet: "Choisis la valeur de ton dé, de 1 à 6.", quand: "Quand une bonne case est à six pas ou moins.", court: "Choisis ton dé", cible: false },
  demi_tour: { nom: "Demi-tour", effet: "Ce tour-ci, avance dans l’autre sens.", quand: "Quand le Blink vient de passer derrière toi.", court: "Pars en arrière", cible: false },
  cle_navette: { nom: "Clé de navette", effet: "Ce tour-ci, les trois navettes s’ouvrent pour toi.", quand: "Quand tu approches d’une navette encore fermée.", court: "Ouvre 3 navettes", cible: false },
  main_baladeuse: { nom: "Main baladeuse", effet: "Chipe 6 pièces au joueur de ton choix.", quand: "Quand il te manque un peu pour le Blink.", court: "Chipe 6 pièces", cible: true },
  ancre: { nom: "Ancre", effet: "Divise par deux le prochain dé d’un joueur.", quand: "Quand quelqu’un va arriver au Blink avant toi.", court: "Freine un rival", cible: true },
  peau_de_banane: { nom: "Peau de banane", effet: "Piège 3 à 6 cases devant un joueur\u00A0: 5 pièces perdues.", quand: "Quand des joueurs se suivent\u00A0: le premier qui s’y arrête paie.", court: "Piège une case", cible: true },
  echangeur: { nom: "Échangeur de places", effet: "Échange ta place avec celle d’un joueur.", quand: "Quand un autre est tout près du Blink.", court: "Échange 2 places", cible: true },
  bouclier: { nom: "Bouclier", effet: "Pare le premier objet qui te vise, jusqu’à ton prochain tour.", quand: "Quand tu as beaucoup de pièces, ou une bonne place.", court: "Pare un objet", cible: false },
  graine: { nom: "Graine", effet: "Plante une Pousse sur ta case\u00A0: les autres paient pour y passer.", quand: "Avant ton dé, sur une case bleue ou rouge très fréquentée.", court: "Plante un péage", cible: false },
};

/** Ce que rapportent et coûtent les cases, recopié de `apps/server/src/moteur/reglages.json` (vérifié par `libelles.test.ts`). */
export const MONTANTS = {
  bleue: 4,
  rouge: 2,
  petite: 2,
  cadeauSiPlein: 3,
  graine: 5,
  /** Péage d’une Pousse qui ne grandit pas, puis ceux du semis, de la pousse et de la citrouille. */
  peage: 5,
  stades: [3, 5, 8],
  banane: 5,
  lunette: 10,
  pieVol: 5,
  pieBlinkEnPlus: 10,
  pommes: 6,
  parPomme: 3,
  tournesol: 5,
  /** Le Crépuscule multiplie les cases bleues et rouges, et les péages. */
  soir: 2,
  navettesParTour: 2,
} as const;

/** Trois titres à toutes les tailles de table (`bonus_fin.categories_tirees`). Un gagnant différent à chaque fois, si possible. */
export const REGLE_FILANTS = "À la fin, trois titres tirés au sort donnent chacun un Blink. Le premier en a déjà un\u00A0? Il va au suivant.";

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
  station: "La boutique",
  transition_mini_jeu: "Clin d’œil",
  mini_jeu: "Clin d’œil",
  recompenses: "Récompenses",
  bonus_fin: "Blinks filants",
  podium: "Classement final",
};
