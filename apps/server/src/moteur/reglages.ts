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
  /** `initial` : case du premier Blink de la partie (si le plateau a cet emplacement), voir CASE_PREMIER_BLINK. */
  blink: { reapparition: string; parmi: number; bruit: number; initial?: string };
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

/**
 * Que fait le moteur quand le joueur actif ne répond pas à la proposition du Blink (8 s écoulées, ou joueur absent
 * qui joue automatiquement) ? Les bots décident eux-mêmes. Décision de Rocma, 18/12 : « refuser ».
 */
export const BLINK_ACHAT_SANS_REPONSE: "acheter" | "refuser" = "refuser";

/**
 * Durées des phases hors tour d’un joueur, en millisecondes. Les durées du tour d’un joueur (annonce, dé, saut de
 * case, effet de case, délais de choix…) viennent de la table de rythme partagée (`RYTHME`, @blink/shared).
 * Surchargeables pour les tests.
 */
export interface Durees {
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

/**
 * Durée nominale d’une manche en secondes, pour N joueurs (spec de la refonte, section 7), lue dans reglages.json :
 * début de tour (`plateau_base_s`, 8 s) + `plateau_par_joueur_s` (25 s) par joueur + mini-jeu (`mini_jeu_nominal_s`,
 * 200 s environ).
 */
export function dureeTourSecondes(nbJoueurs: number, r: Reglages = REGLAGES): number {
  const d = r.duree;
  return d.plateau_base_s + nbJoueurs * d.plateau_par_joueur_s + d.mini_jeu_nominal_s;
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
