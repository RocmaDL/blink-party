// Types partagés du mini-jeu « Balade mystère » (créé par « npm run nouveau-mini-jeu »).
// Une balade filmée passe à la télé ; chaque joueur pose une épingle sur la carte du monde de son téléphone.
// Le serveur envoie ces vues dans « miniJeu:vue » ({ miniJeuId, vue }) et reçoit les messages dans « miniJeu ».
// Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";

export const ID_BALADE_MYSTERE = "balade-mystere";

/** Nombre de manches par partie. */
export const BALADE_MYSTERE_MANCHES = 3;

/** Position en degrés décimaux (latitude de -90 à 90, longitude de -180 à 180). */
export interface PositionBalade {
  lat: number;
  lon: number;
}

/** Message d’un téléphone : l’épingle posée pour la manche `manche` (numérotée à partir de 0). */
export interface MessageBaladeMystere extends PositionBalade {
  manche: number;
}

/** Lieu révélé à la fin d’une manche. */
export interface LieuBalade extends PositionBalade {
  ville: string;
  pays: string;
  /** Chaîne YouTube qui a filmé la balade (crédit affiché à la révélation). */
  chaine: string;
}

/** Estimation d’un joueur pour une manche, révélée avec le lieu. */
export interface EstimationBalade extends PositionBalade {
  joueurId: IdJoueur;
  distanceKm: number;
  points: number;
}

export type VueTeleBaladeMystere =
  | { etape: "intro"; regle: string; rappel: boolean }
  | {
      etape: "jeu";
      mode: "devinette";
      manche: number;
      totalManches: number;
      /** Vidéo YouTube et seconde de départ. */
      video: { id: string; debut: number };
      /** La télé peut-elle jouer le son (réglage de la partie) ? */
      son: boolean;
      /** Fin du chargement de la vidéo : le chrono part et les épingles sont acceptées (ms, horloge du serveur). */
      ouvertA: number;
      /** Fin de la devinette (ms, horloge du serveur). */
      finMancheA: number;
      /** Qui a déjà posé son épingle (jamais où : la télé est vue de tous). */
      repondus: IdJoueur[];
    }
  | {
      etape: "jeu";
      mode: "revelation";
      manche: number;
      totalManches: number;
      lieu: LieuBalade;
      /** Du plus proche au plus loin ; les joueurs sans épingle n’y figurent pas. */
      estimations: EstimationBalade[];
      /** Totaux après cette manche, du premier au dernier. */
      totaux: { joueurId: IdJoueur; total: number }[];
      finRevelationA: number;
    }
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; total: number; distanceTotaleKm: number | null }[];
      lieux: { ville: string; pays: string }[];
    };

export type VueTelephoneBaladeMystere =
  | { etape: "intro"; regle: string }
  | {
      etape: "devinette";
      manche: number;
      totalManches: number;
      /** Avant cette heure, la vidéo se charge : la carte attend. */
      ouvertA: number;
      finMancheA: number;
      /** Épingle déjà envoyée pour cette manche, ou null. */
      envoye: PositionBalade | null;
    }
  | {
      etape: "revelation";
      manche: number;
      totalManches: number;
      lieu: LieuBalade;
      /** Ma propre estimation, ou null si je n’ai rien posé. */
      mien: EstimationBalade | null;
      total: number;
    }
  | { etape: "resultats"; rang: number; total: number };
