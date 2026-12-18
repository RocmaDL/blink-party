// Réglages du jeu : copie de game-design/simulation/reglages.json, chargée au démarrage.
import reglagesJson from "./reglages.json";

export interface ReglagesObjet {
  prix: number;
  actif: boolean;
  vol?: number;
  perte?: number;
  duree_tours?: number;
}

export interface ReglagesChaos {
  id: string;
  poids: number;
  bon: boolean;
  [cle: string]: number | string | boolean;
}

export interface Reglages {
  tours_par_defaut: number;
  pieces_depart: number;
  prix_blink: number;
  des: { faces: number };
  inventaire_max: number;
  cases: {
    bleue: number;
    rouge: number;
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
  bonus_fin: { blinks_par_categorie: number; categories_tirees: number };
  objets: Record<string, ReglagesObjet>;
  objets_gratuits: string[];
  chaos: ReglagesChaos[];
  blink: { reapparition: string; parmi: number; bruit: number };
  duree: {
    plateau_base_s: number;
    plateau_par_joueur_s: number;
    mini_jeu_nominal_s: number;
    ouverture_et_fin_s: number;
    mini_jeu_plafond_s: number;
  };
  prix_blink_par_tours: { tours_max: number; prix: number }[];
  gains_mini_jeu_par_rang: Record<string, number[]>;
}

export const REGLAGES: Reglages = reglagesJson as unknown as Reglages;

/** Durées des phases, en millisecondes (game-design/01-boucle-de-tour.md). Surchargeables pour les tests. */
export interface Durees {
  annonceMs: (nbJoueurs: number) => number;
  fenetreObjetsDeMs: number;
  fenetreObjetsSeulsMs: number;
  revelationMs: (nbJoueurs: number) => number;
  routeMs: number;
  deplacementMs: (nbJoueurs: number, plusLongChemin: number) => number;
  blinkMs: number;
  recapMs: (nbJoueurs: number, nbScenes: number) => number;
  stationMs: number;
  transitionMiniJeuMs: number;
  introMiniJeuMs: number;
  resultatsMiniJeuMs: number;
  recompensesMs: number;
  objetGratuitMs: number;
  bonusIntroMs: number;
  bonusParCategorieMs: number;
  tirageMs: number;
  /** Délai maximal avant qu’un bot agisse, et minimal (millisecondes). */
  botDelaiMinMs: number;
  botDelaiMaxMs: number;
}

export const DUREES: Durees = {
  annonceMs: (n) => (n <= 5 ? 6000 : 8000),
  fenetreObjetsDeMs: 15_000,
  fenetreObjetsSeulsMs: 10_000,
  revelationMs: (n) => (n <= 4 ? 4000 : 8000),
  routeMs: 6000,
  deplacementMs: (n, plusLong) => Math.max(n <= 4 ? 8000 : 10_000, 500 * plusLong + 2000),
  blinkMs: 4000,
  recapMs: (n, scenes) => 8000 + 1000 * n + 4000 * Math.min(3, scenes),
  stationMs: 15_000,
  transitionMiniJeuMs: 5000,
  introMiniJeuMs: 15_000,
  resultatsMiniJeuMs: 15_000,
  recompensesMs: 8000,
  objetGratuitMs: 8000,
  bonusIntroMs: 4000,
  bonusParCategorieMs: 15_000,
  tirageMs: 8000,
  botDelaiMinMs: 600,
  botDelaiMaxMs: 3500,
};

/** Durée nominale d’un tour en secondes, pour N joueurs (07-regles-generales.md). */
export function dureeTourSecondes(nbJoueurs: number, r: Reglages = REGLAGES): number {
  return r.duree.plateau_base_s + r.duree.plateau_par_joueur_s * nbJoueurs + r.duree.mini_jeu_nominal_s;
}

/** Nombre de tours pour une durée en minutes (minimum 4). */
export function toursPour(dureeMinutes: number, nbJoueurs: number, r: Reglages = REGLAGES): number {
  const brut = (dureeMinutes * 60 - r.duree.ouverture_et_fin_s) / dureeTourSecondes(nbJoueurs, r);
  return Math.max(4, Math.floor(brut + 0.5));
}

/** Applique BLINK_TOURS_MAX s’il contient un entier positif valide. */
export function plafonnerTours(tours: number, valeur?: string): number {
  const texte = valeur?.trim();
  if (!texte || !/^\d+$/.test(texte)) return tours;
  const plafond = Number(texte);
  return Number.isSafeInteger(plafond) && plafond > 0 ? Math.min(tours, plafond) : tours;
}

/** Prix du Blink selon le nombre de tours (02-economie.md). */
export function prixBlinkPour(tours: number, r: Reglages = REGLAGES): number {
  const ligne = r.prix_blink_par_tours.find((l) => tours <= l.tours_max);
  return ligne ? ligne.prix : r.prix_blink;
}
