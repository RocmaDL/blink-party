// Réglages du jeu : copie de game-design/simulation/reglages.json, chargée au démarrage.
import reglagesJson from "./reglages.json";

export interface ReglagesObjet {
  prix: number;
  actif: boolean;
  vol?: number;
  perte?: number;
  duree_tours?: number;
  /** Vrai : jamais dans l’offre de la Station (la Graine ne se vend qu’à la Serre). */
  hors_station?: boolean;
}

/**
 * Clairière et attractions (docs/superpowers/specs/2026-12-22-plateau-carrefours-et-attractions.md, section 4). Valeurs
 * réglées par la mesure : apps/server/outils/equilibre.ts.
 */
export interface ReglagesAttractions {
  /**
   * Faux : règles d’avant (les deux sorties de la Clairière sont libres et gratuites, l’ancien Vol de Blink à l’arrêt, ni
   * Citerne, ni duel, ni Crépuscule). Sert à mesurer ce que les attractions changent.
   */
  actif: boolean;
  /** Prix pour tourner le Grand Tournesol. */
  tournesol: { prix: number };
  /** Pièces de la Citerne au lancement, après une vidange, et au plus. */
  citerne: { depart: number; reste: number; max: number };
  /**
   * Ce que verse un passant, selon l’âge de la Pousse : semis, pousse, citrouille (`stades`), ou un montant fixe là où elle ne
   * grandit pas (`peage`). Et combien de Pousses un joueur peut avoir, moins dès cinq joueurs. Prix de la Graine : `objets.graine.prix`.
   */
  pousses: { peage: number; stades: [number, number, number]; par_joueur: number; par_joueur_des_5: number };
  lunette: { prix: number };
  /** Pièces volées, et ce qui s’ajoute au prix du prochain Blink du voleur pour en voler un. */
  pie: { vol: number; supplement_blink: number };
  /** Pommes de l’arbre, véreuse comprise, et pièces par bonne pomme. */
  cueillette: { pommes: number; par_pomme: number };
  duel: { mise: number };
  /** Facteur des cases bleues et rouges, des péages et des duels. Il commence avec la nouveauté `final`. */
  crepuscule: { facteur: number };
}

/** Un événement Chaos (cases/chaos/) : son poids au tirage et ses montants. Les poids font 60 pour les mauvais, 40 pour les bons. */
export interface ReglagesChaos {
  id: string;
  poids: number;
  bon: boolean;
  [cle: string]: number | string | boolean;
}

/** Un événement du plateau : activable seul, avec son poids au tirage et ses montants. */
export interface ReglagesEvenement {
  actif: boolean;
  poids: number;
  [cle: string]: number | boolean;
}

/** Événements aléatoires du plateau (docs/superpowers/specs/2026-12-22-evenements-aleatoires.md, section 3). */
export interface ReglagesEvenements {
  /** Faux : aucun événement, quel que soit le reste. */
  actif: boolean;
  /** Premier tour où un événement peut arriver, jamais avant la nouveauté `chaos`. */
  premier_tour: number;
  /** Un événement tous les N tours à partir du premier. */
  tous_les: number;
  /** Vrai pour en permettre un au dernier tour. */
  dernier_tour: boolean;
  /** Dès qu’un joueur a ce nombre de Blinks, les événements qui facilitent l’achat ne sont plus tirés. */
  blinks_max_pour_aide: number;
  liste: Record<string, ReglagesEvenement>;
}

/** Paris sur le dé des autres (docs/superpowers/specs/2026-12-23-paris-sur-le-de.md). Une mise juste revient toujours en plus du gain. */
export interface ReglagesParis {
  actif: boolean;
  /** « 2 ou plus » : 1 pièce gagnée par tranche de tant de pièces misées, et mise minimale. */
  sur_tranche: number;
  /** « 1, 2, 3 » ou « 4, 5, 6 », puis le bon chiffre : gain pour 1 pièce misée. */
  moitie_fois: number;
  chiffre_fois: number;
  /** Dès tant de bonnes réponses d’affilée, chaque nouvelle rapporte `serie_bonus` pièces de plus. */
  serie_des: number;
  serie_bonus: number;
}

export interface Reglages {
  tours_par_defaut: number;
  pieces_depart: number;
  /** Prix du Blink selon le nombre de Blinks déjà achetés : le premier, le deuxième, puis tous les suivants au dernier palier. */
  prix_blink_paliers: number[];
  /** Achats comptés : ceux de toute la table (même prix pour tous), ou ceux du joueur. */
  prix_blink_portee: "table" | "joueur";
  /** Le plateau évolue (@blink/shared, evolution.ts). Faux : tout est ouvert dès le premier tour (mesures, essais d’une règle). */
  evolution: { actif: boolean };
  des: { faces: number };
  inventaire_max: number;
  /** Navettes ouvertes à chaque tour, de 0 à 3 (décision du 22/12/2026 : 2 ; mettre 1 pour revenir à la règle d’avant). */
  navettes_ouvertes: number;
  cases: {
    bleue: number;
    rouge: number;
    /** Case d’une nouveauté pas encore ouverte. */
    petite: number;
    cadeau_pieces_si_plein: number;
    vol_blink: { actif: boolean; immunite_tours: number };
    boutique_achats_max: number;
  };
  mini_jeu: { gain_rang_1: number; gain_dernier_rang: number; objet_gratuit_gagnant: boolean; ecart_competence: number };
  rattrapage: {
    actif: boolean;
    condition_ecart_blinks: number;
    remise_boutique: number;
    prime_mini_jeu: number;
    chaos_bon_x: number;
    chaos_mauvais_x: number;
    plafond_pieces_par_tour: number;
  };
  boutique: { objets_proposes: number };
  /** `categories_tirees` : nombre de Blinks filants selon le nombre de joueurs classés. */
  bonus_fin: { blinks_par_categorie: number; categories_tirees: Record<string, number> };
  objets: Record<string, ReglagesObjet>;
  objets_gratuits: string[];
  chaos: ReglagesChaos[];
  /** `initial` : premier Blink de l’ancienne simulation et de la démo Godot, sur les 78 cases. Le moteur lit `Plateau.premierBlink`. */
  /** `distance_min` : le Blink ne se pose jamais à moins de tant de cases devant un joueur, ni sur sa case. */
  blink: { reapparition: string; parmi: number; bruit: number; distance_min: number; initial?: string };
  duree: {
    plateau_base_s: number;
    plateau_par_joueur_s: number;
    mini_jeu_nominal_s: number;
    ouverture_et_fin_s: number;
    mini_jeu_plafond_s: number;
  };
  gains_mini_jeu_par_rang: Record<string, number[]>;
  evenements: ReglagesEvenements;
  attractions: ReglagesAttractions;
  paris: ReglagesParis;
}

export const REGLAGES: Reglages = reglagesJson as unknown as Reglages;

/**
 * Durées des phases hors tour d’un joueur, en millisecondes. Les durées du tour d’un joueur (annonce, dé, saut de
 * case, effet de case…) viennent de la table de rythme partagée (`RYTHME`, @blink/shared).
 * Surchargeables pour les tests.
 */
export interface Durees {
  transitionMiniJeuMs: number;
  introMiniJeuMs: number;
  /** Jeu déjà joué dans la partie : le temps de lire son rappel, puis « 3, 2, 1 » sur tous les écrans. */
  introMiniJeuConnuMs: number;
  resultatsMiniJeuMs: number;
  recompensesMs: number;
  /** Le gagnant vient de choisir son objet : le temps de le voir à la télé. */
  objetChoisiMs: number;
  bonusIntroMs: number;
  bonusParCategorieMs: number;
  tirageMs: number;
  /** Délai maximal avant qu’un bot agisse, et minimal (millisecondes). */
  botDelaiMinMs: number;
  botDelaiMaxMs: number;
}

export const DUREES: Durees = {
  transitionMiniJeuMs: 5000,
  introMiniJeuMs: 15_000,
  introMiniJeuConnuMs: 7_000,
  resultatsMiniJeuMs: 15_000,
  recompensesMs: 8000,
  objetChoisiMs: 2500,
  bonusIntroMs: 4000,
  bonusParCategorieMs: 15_000,
  tirageMs: 8000,
  botDelaiMinMs: 600,
  botDelaiMaxMs: 3500,
};

/**
 * Durée nominale d’une manche en secondes, pour N joueurs (spec de la refonte, section 7), lue dans reglages.json :
 * début de tour (`plateau_base_s`, 18 s, événements du plateau compris) + `plateau_par_joueur_s` (35 s, sans délai pour
 * choisir) par joueur + mini-jeu tout compris (`mini_jeu_nominal_s`, 330 s).
 */
export function dureeTourSecondes(nbJoueurs: number, r: Reglages = REGLAGES): number {
  const d = r.duree;
  return d.plateau_base_s + nbJoueurs * d.plateau_par_joueur_s + d.mini_jeu_nominal_s;
}

/** Moins de 6 tours, les nouveautés du plateau se marchent dessus ; plus de 12, elles se font attendre. */
export const TOURS_MIN = 6;
export const TOURS_MAX = 12;

/** Nombre de tours pour une durée en minutes. */
export function toursPour(dureeMinutes: number, nbJoueurs: number, r: Reglages = REGLAGES): number {
  const brut = (dureeMinutes * 60 - r.duree.ouverture_et_fin_s) / dureeTourSecondes(nbJoueurs, r);
  return Math.min(TOURS_MAX, Math.max(TOURS_MIN, Math.floor(brut + 0.5)));
}

/** Applique BLINK_TOURS_MAX s’il contient un entier positif valide. */
export function plafonnerTours(tours: number, valeur?: string): number {
  const texte = valeur?.trim();
  if (!texte || !/^\d+$/.test(texte)) return tours;
  const plafond = Number(texte);
  return Number.isSafeInteger(plafond) && plafond > 0 ? Math.min(tours, plafond) : tours;
}
