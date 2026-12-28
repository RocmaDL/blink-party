// Types partagés du mini-jeu « Balade ministère » (créé par « npm run nouveau-mini-jeu »).
// Une balade filmée passe à la télé ; chaque joueur pose une épingle sur la carte du monde de son téléphone.
// Le serveur envoie ces vues dans « miniJeu:vue » ({ miniJeuId, vue }) et reçoit les messages dans « miniJeu ».
// Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_BALADE_MYSTERE = "balade-mystere";

/** Ce que tous les écrans savent de la balade en cours. */
export interface TourBalade {
  /** Numéro de la balade, à partir de 0. */
  manche: number;
  /** Nombre de balades de la partie, connu d’avance. */
  manches: number;
  /** Les points sont multipliés par 1, ou par 2 à la dernière balade. */
  fois: number;
  derniere: boolean;
  /** Une balade pour de faux, avant le vrai jeu : rien n’y compte. */
  entrainement: boolean;
}

/** Position en degrés décimaux (latitude de -90 à 90, longitude de -180 à 180). */
export interface PositionBalade {
  lat: number;
  lon: number;
}

/**
 * Message d’un téléphone : où est mon épingle, et est-ce que j’ai fini. Envoyé à chaque déplacement de l’épingle ; le
 * serveur garde le dernier reçu, qui compte à la fin du temps, verrouillé ou non.
 */
export interface MessageBaladeMystere extends PositionBalade {
  /** Numéro de la balade (à partir de 0) : un message en retard ne pose rien sur la suivante. */
  manche: number;
  /** « J’ai fini ». Se défait en renvoyant `false`. */
  verrou: boolean;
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
      /** Fin du chargement de la vidéo : le chrono part (ms, horloge du serveur). */
      ouvertA: number;
      /** Fin de la devinette (ms, horloge du serveur). */
      finMancheA: number;
      /** Les mêmes, en durées depuis le début de la manche : pour la voix, qui ne connaît pas l’heure. */
      chargementMs: number;
      devinetteMs: number;
      /** Qui a une épingle sur la carte (jamais où : la télé est vue de tous). */
      poses: IdJoueur[];
      /** Parmi eux, qui a dit « J’ai fini ». */
      finis: IdJoueur[];
      /** Ceux dont on attend encore le « J’ai fini ». */
      attendus: IdJoueur[];
      /** Indices déjà donnés à tous. Jamais la ville ni le pays. */
      indices: string[];
      /** Tous les indices, à montrer si la vidéo ne se lance pas : on joue quand même. */
      secours: string[];
      /** Classement provisoire, montré pendant le chargement de la dernière balade (null sinon). */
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
      /** Avant cette heure, la vidéo se charge : l’épingle se pose déjà, « J’ai fini » attend. */
      ouvertA: number;
      finMancheA: number;
      /** Mon épingle telle que le serveur la garde, ou null. */
      epingle: PositionBalade | null;
      /** J’ai dit « J’ai fini ». */
      fini: boolean;
      /** Combien ont fini, sur combien de joueurs présents. */
      finis: number;
      presents: number;
      indices: string[];
    })
  | (TourBalade & {
      etape: "revelation";
      lieu: LieuBalade;
      /** Ma propre estimation, ou null si je n’ai rien posé. */
      mien: EstimationBalade | null;
      total: number;
      /** Mon rang après cette balade. */
      rang: number;
    })
  | { etape: "resultats"; rang: number; total: number; issue: IssueMiniJeu };
