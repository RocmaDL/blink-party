// Constantes partagées entre le serveur de jeu et le web.
// Couleurs et astres : direction-artistique/system/tokens.json (DESIGN.md fait foi).

export const PORT_SERVEUR = 2567;
export const PORT_WEB = 3000;
export const NOM_SALLE = "partie";

/** Alphabet du code de partie : sans O/0, I/1/L, S/5, B/8, Z/2 (DA). */
export const ALPHABET_CODE = "ACDEFGHJKMNPQRTUVWXY34679";
export const LONGUEUR_CODE = 4;

export const JOUEURS_MIN = 3;
export const JOUEURS_MAX = 8;
export const PSEUDO_MAX = 12;

/** Durées proposées au lobby. Pas moins de 60 : un mini-jeu dure au moins 5 minutes, et une partie a au moins 4 tours. */
export const DUREES_MINUTES = [60, 90, 120] as const;
export type DureeMinutes = (typeof DUREES_MINUTES)[number];
export const DUREE_MINUTES_DEFAUT: DureeMinutes = 90;

export const ASTRES = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee"] as const;
export type Astre = (typeof ASTRES)[number];

export const COULEURS = {
  tomate: "#FF3D2E",
  ciel: "#7AB4FF",
  pomme: "#C8F290",
  lilas: "#9670FF",
  mandarine: "#FFA114",
  lagon: "#3FE6E6",
  rose: "#F7699F",
  lune: "#F4F1E4",
} as const;
export type Couleur = keyof typeof COULEURS;

/** Association par défaut astre ↔ couleur (planche de la DA). */
export const COULEUR_PAR_DEFAUT: Record<Astre, Couleur> = {
  anneau: "tomate",
  croissant: "ciel",
  comete: "pomme",
  caillou: "lilas",
  soleil: "mandarine",
  nuage: "lagon",
  satellite: "rose",
  fusee: "lune",
};

/** Objets du jeu : les 9 de la Station (game-design/04-objets-et-boutique.md), puis la Graine, vendue à la Serre seulement. */
export const OBJETS = [
  "de_double",
  "de_choisi",
  "demi_tour",
  "cle_navette",
  "main_baladeuse",
  "ancre",
  "peau_de_banane",
  "echangeur",
  "bouclier",
  "graine",
] as const;
export type IdObjet = (typeof OBJETS)[number];

/** `vol_blink` : la Pie. Les quatre derniers : attractions de quartier (`serre`, `lunette`, `cueillette`) et centre (`citerne`). */
export const TYPES_CASE = ["bleue", "rouge", "blink", "boutique", "chaos", "cadeau", "vol_blink", "depart", "serre", "lunette", "cueillette", "citerne"] as const;
export type TypeCase = (typeof TYPES_CASE)[number];
