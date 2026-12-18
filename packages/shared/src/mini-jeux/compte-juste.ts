// Types du mini-jeu de démonstration « Compte juste » (voir game-design/08-contrat-mini-jeu.md, section 7).
// Le serveur envoie ces vues dans le message « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages du téléphone dans « miniJeu » ({ message }).

import type { IdJoueur } from "../protocole.js";

export const ID_COMPTE_JUSTE = "compte-juste";

/** Bornes de la saisie côté téléphone (le serveur refuse tout ce qui sort de ces bornes). */
export const COMPTE_JUSTE_MIN = 0;
export const COMPTE_JUSTE_MAX = 999;

/** Message envoyé par un téléphone : le nombre de pièces estimé dans le pot (entier). */
export interface MessageCompteJuste {
  valeur: number;
}

/** Vue de la Télé. */
export type VueTeleCompteJuste =
  | { etape: "intro"; regle: string; rappel: boolean }
  | {
      etape: "jeu";
      /** Fin de la phase de jeu (ms, horloge du serveur). */
      finA: number;
      /** Joueurs qui ont déjà répondu (sans révéler leur valeur). */
      repondus: IdJoueur[];
      attendus: IdJoueur[];
    }
  | {
      etape: "resultats";
      bonNombre: number;
      /** Du 1er au dernier. `valeur` et `ecart` valent null pour qui n’a pas répondu. */
      classement: { joueurId: IdJoueur; valeur: number | null; ecart: number | null }[];
      faitsMarquants: string[];
    };

/** Vue d’un téléphone. */
export type VueTelephoneCompteJuste =
  | { etape: "intro"; regle: string }
  | {
      etape: "saisie";
      finA: number;
      min: number;
      max: number;
      /** Valeur déjà envoyée par ce joueur, ou null. Une seule réponse par joueur. */
      valeurEnvoyee: number | null;
    }
  | {
      etape: "resultats";
      rang: number;
      bonNombre: number;
      maReponse: number | null;
      ecart: number | null;
    };
