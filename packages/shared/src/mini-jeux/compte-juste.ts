// Types du mini-jeu « Compte juste » (voir game-design/08-contrat-mini-jeu.md, section 7).
// Le serveur envoie ces vues dans le message « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages du téléphone dans « miniJeu » ({ message }).

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_COMPTE_JUSTE = "compte-juste";

/** Bornes de la saisie (le serveur refuse le reste). Les mêmes pour tous les pots : elles ne trahissent rien. */
export const COMPTE_JUSTE_MIN = 0;
export const COMPTE_JUSTE_MAX = 400;

/**
 * Message envoyé par un téléphone : le nombre de pièces compté (entier). `brouillon` : tapé, pas encore validé. Le serveur garde
 * le dernier et le compte si le temps s’arrête avant ; `null` l’efface (champ vidé).
 */
export type MessageCompteJuste = { valeur: number } | { valeur: number | null; brouillon: true };

/**
 * Ce qu’on fait devant le pot.
 * - `coup-d-oeil` : le pot plein s’ouvre quelques secondes ;
 * - `une-par-une` : les pièces tombent dans le pot fermé ;
 * - `tri` : des dés sont mêlés aux pièces, qu’il ne faut pas compter ;
 * - `perce` : le nombre de départ est affiché, puis le pot perd des pièces (et parfois en reçoit).
 */
export type EpreuveCompteJuste = "coup-d-oeil" | "une-par-une" | "tri" | "perce";

/** Une pièce qui entre dans le pot (1) ou qui en sort (-1), `a` ms après `debutA`. */
export interface MouvementPiece {
  a: number;
  sens: 1 | -1;
}

/** Le pot en cours : ce que montrent tous les écrans de la manche. */
export interface PotCompteJuste {
  /** Numéro du pot, à partir de 1, et le nombre de pots de la partie. */
  pot: number;
  pots: number;
  /** Pot d’essai (entraînement) : rien ne compte. */
  essai: boolean;
  /** Le dernier pot de la partie, le plus gros. */
  dernier: boolean;
  /** Points du joueur le plus proche ; la moitié au deuxième, le quart au troisième. Un compte juste vaut double. */
  points: number;
  /** L’épreuve (`mode` : chaque épreuve est un écran à relire, voir scripts/mini-jeu/navigateur.mjs). */
  mode: EpreuveCompteJuste;
}

export interface ReponsePot {
  joueurId: IdJoueur;
  valeur: number | null;
  ecart: number | null;
  gain: number;
}

/** Vue de la Télé. */
export type VueTeleCompteJuste =
  | { etape: "intro"; regle: string; rappel: boolean }
  | (PotCompteJuste & {
      etape: "montre";
      /** Début de l’épreuve (ms, horloge du serveur) : tout ce qui bouge part de là. */
      debutA: number;
      /** Le pot s’ouvre et se referme (épreuves `coup-d-oeil` et `tri`), en ms après `debutA`. */
      ouvre: number;
      ferme: number;
      /** Pièces et dés visibles dans le pot ouvert ; 0 pour les épreuves à pot fermé. */
      pieces: number;
      des: number;
      /** Pièces du pot percé au départ, sinon `null`. */
      depart: number | null;
      mouvements: MouvementPiece[];
    })
  | (PotCompteJuste & {
      etape: "saisie";
      /** Fin de la saisie (ms, horloge du serveur), et sa durée. */
      finA: number;
      dureeMs: number;
      depart: number | null;
      /** Joueurs qui ont déjà répondu (sans révéler leur valeur). */
      repondus: IdJoueur[];
      attendus: IdJoueur[];
    })
  | (PotCompteJuste & {
      etape: "revelation";
      bonNombre: number;
      des: number;
      /** Du plus proche au plus loin, puis ceux qui n’ont pas répondu. */
      reponses: ReponsePot[];
    })
  | {
      etape: "classement";
      /** Points du pot suivant, et s’il est le dernier : ce qui attend les joueurs. */
      points: number;
      dernier: boolean;
      classement: { joueurId: IdJoueur; points: number }[];
    }
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; points: number; justes: number }[];
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. */
export type VueTelephoneCompteJuste =
  | { etape: "intro"; regle: string }
  | (PotCompteJuste & { etape: "montre"; depart: number | null })
  | (PotCompteJuste & {
      etape: "saisie";
      finA: number;
      dureeMs: number;
      depart: number | null;
      min: number;
      max: number;
      /** Valeur validée par ce joueur, ou null. Une seule réponse par pot. */
      valeurEnvoyee: number | null;
      /** Dernier nombre tapé sans être validé, ou null : il compte si le temps s’arrête, et il revient après une coupure. */
      brouillon: number | null;
    })
  | (PotCompteJuste & { etape: "revelation"; bonNombre: number; maReponse: number | null; ecart: number | null; gain: number; total: number })
  | { etape: "classement"; rang: number; total: number; points: number; dernier: boolean }
  | { etape: "resultats"; rang: number; total: number; justes: number; issue: IssueMiniJeu };
