// Types partagés du mini-jeu « Balade ministère » (créé par « npm run nouveau-mini-jeu »).
// Une balade filmée passe à la télé ; chaque joueur pose une épingle sur la carte du monde de son téléphone.
// Le serveur envoie ces vues dans « miniJeu:vue » ({ miniJeuId, vue }) et reçoit les messages dans « miniJeu ».
// Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_BALADE_MYSTERE = "balade-mystere";

/**
 * Le moment de la partie : première série, seconde série (points doubles, moins de temps), puis une dernière balade aux
 * points triples. Le nombre de balades dépend de la vitesse des joueurs : il n’est pas annoncé.
 */
export type SerieBalade = "premiere" | "double" | "finale";

/** Ce que tous les écrans savent de la balade en cours. */
export interface TourBalade {
  /** Numéro de la balade, à partir de 0. */
  manche: number;
  serie: SerieBalade;
  /** Les points sont multipliés par 1, 2 ou 3. */
  fois: number;
}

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
  | (TourBalade & {
      etape: "jeu";
      mode: "devinette";
      /** Vidéo YouTube et seconde de départ. */
      video: { id: string; debut: number };
      /** La télé peut-elle jouer le son (réglage de la partie) ? */
      son: boolean;
      /** Fin du chargement de la vidéo : le chrono part et les épingles sont acceptées (ms, horloge du serveur). */
      ouvertA: number;
      /** Fin de la devinette (ms, horloge du serveur). */
      finMancheA: number;
      /** Qui a déjà posé son épingle (jamais où : la télé est vue de tous), et qui cherche encore. */
      repondus: IdJoueur[];
      attendus: IdJoueur[];
      /** Si la vidéo ne se lance pas, la télé montre ces phrases : on joue quand même. Jamais la ville ni le pays. */
      indices: string[];
      /** Classement provisoire, montré pendant le chargement quand la série change (null sinon). */
      classement: { joueurId: IdJoueur; total: number }[] | null;
    })
  | (TourBalade & {
      etape: "jeu";
      mode: "revelation";
      /** Vidéo de la balade suivante, à lancer dès maintenant, cachée et muette ; `null` après la dernière. */
      prochaine: { id: string; debut: number; son: boolean } | null;
      lieu: LieuBalade;
      /** Du plus proche au plus loin ; les joueurs sans épingle n’y figurent pas. */
      estimations: EstimationBalade[];
      /** Ceux qui n’ont rien posé. */
      sansEpingle: IdJoueur[];
      /** Totaux après cette manche, du premier au dernier. */
      totaux: { joueurId: IdJoueur; total: number }[];
      finRevelationA: number;
    })
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; total: number; distanceTotaleKm: number | null }[];
      issue: IssueMiniJeu;
      lieux: { ville: string; pays: string }[];
      /** L’épingle la plus proche de toute la partie, ou null si personne n’a rien posé. */
      meilleure: { joueurId: IdJoueur; distanceKm: number; ville: string } | null;
    };

export type VueTelephoneBaladeMystere =
  | { etape: "intro"; regle: string }
  | (TourBalade & {
      etape: "devinette";
      /** Avant cette heure, la vidéo se charge : la carte attend. */
      ouvertA: number;
      finMancheA: number;
      /** Épingle déjà envoyée pour cette manche, ou null. */
      envoye: PositionBalade | null;
      /** Mon rang provisoire, montré pendant le chargement quand la série change (null sinon). */
      rang: number | null;
    })
  | (TourBalade & {
      etape: "revelation";
      lieu: LieuBalade;
      /** Ma propre estimation, ou null si je n’ai rien posé. */
      mien: EstimationBalade | null;
      total: number;
    })
  | { etape: "resultats"; rang: number; total: number; issue: IssueMiniJeu };
