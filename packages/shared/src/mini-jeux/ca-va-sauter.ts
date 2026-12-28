// Types partagés du mini-jeu « Ça va sauter » : une bombe passe de joueur en joueur ; trouver un mot qui contient ses
// lettres avant qu’elle saute. Une seule vie : le premier sauté est dernier, le dernier debout gagne. Le serveur envoie ces
// vues dans « miniJeu:vue » et reçoit les messages d’un téléphone dans « miniJeu ». Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_CA_VA_SAUTER = "ca-va-sauter";

/** Même mèche brûlée, celui qui reçoit la bombe a ce temps. Il rétrécit à chaque passage de plus : ça finit par sauter. */
export const SAUTER_TOUR_MIN_MS = 5000;
/** Première fois qu’on reçoit la bombe : elle est encore froide. Rien trouvé au bout de ce temps, elle passe sans sauter. */
export const SAUTER_PREMIER_TOUR_MS = 15_000;
/** Longueur maximale de la frappe. */
export const SAUTER_MOT_MAX = 25;
/** Un éliminé souffle sur la bombe une fois par période. */
export const SAUTER_SOUFFLE_MS = 3000;
/** À partir de cette tension, c’est la panique, à la télé comme au téléphone. */
export const SAUTER_PANIQUE = 0.8;

/** Pourquoi un mot est refusé. On peut retenter autant de fois qu’on veut avant l’explosion. */
export type RefusSauter = "lettres" | "inconnu" | "deja_dit";

/** Message d’un téléphone. Les mots sont en majuscules sans accent (A à Z) : le clavier du jeu n’a rien d’autre. */
export type MessageCaVaSauter =
  /** La frappe en cours, montrée en direct : le mot entier, à chaque lettre (débit limité par le téléphone). */
  | { tour: number; frappe: string }
  /** Le mot proposé. */
  | { tour: number; mot: string }
  /** Un éliminé souffle : l’écran de la télé tremble. Rien ne change pour la bombe. */
  | { souffle: true };

export interface JoueurSauter {
  joueurId: IdJoueur;
  /** Sa place finale une fois sauté (la dernière pour le premier), `null` tant qu’il est debout. */
  place: number | null;
  mots: number;
}

/** Ce qui vient de se passer, pour l’animer une fois : `n` change à chaque nouveau fait. */
export type FaitSauter =
  /** `inExtremis` : mot trouvé en pleine panique. */
  | { n: number; type: "valide"; joueurId: IdJoueur; mot: string; inExtremis: boolean }
  /** `lettres` : celles qu’il fallait, pour dire « il manque OUR ». */
  | { n: number; type: "refus"; joueurId: IdJoueur; mot: string; raison: RefusSauter; lettres: string }
  /** `exemple` : un mot qui marchait. Les lettres changent aussitôt, il ne sert plus à personne. */
  | { n: number; type: "boum"; joueurId: IdJoueur; elimine: boolean; exemple: string }
  /** La bombe passe sans exploser : joueur parti (`absent`), ou temps écoulé pendant l’entraînement (`temps`). */
  | { n: number; type: "passe"; joueurId: IdJoueur; pourquoi: "absent" | "temps"; exemple: string };

/** Le dernier souffle d’un éliminé, à jouer une fois : `n` change à chaque souffle. */
export interface SouffleSauter {
  n: number;
  joueurId: IdJoueur;
}

/** Ce que la télé et les téléphones savent tous de la bombe en jeu. */
export interface BombeSauter {
  /** `depart` : la partie ou le duel s’annonce. `tour` : quelqu’un cherche. `boum` : la bombe vient de sauter. */
  mode: "depart" | "tour" | "boum";
  /** Augmente à chaque passage de la bombe. */
  tour: number;
  actifId: IdJoueur | null;
  /** Les 2 ou 3 lettres à placer, à la suite et dans cet ordre. */
  lettres: string;
  /** Ce que le joueur visé est en train de taper. */
  frappe: string;
  fait: FaitSauter | null;
  /**
   * De 0 à 1, brouillée exprès : la part de mèche brûlée et la cadence des mots. C’est tout ce qu’on saura : l’heure de
   * l’explosion ne sort jamais du serveur.
   */
  tension: number;
  /** La plus haute tension déjà montrée par cette bombe : la voix ne parle qu’à un nouveau sommet. */
  sommet: number;
  /** Mots trouvés coup sur coup, à toute vitesse, par toute la table : 0, puis 2, 3, 4… */
  combo: number;
  /** Plus que deux joueurs debout. */
  duel: boolean;
  /** Une partie pour de faux : personne n’est éliminé. */
  entrainement: boolean;
}

/** Vue de la Télé. */
export type VueTeleCaVaSauter =
  | { etape: "intro"; regle: string; exemple: { lettres: string; mot: string } }
  | ({
      etape: "jeu";
      /** Dans l’ordre du cercle, qui ne change pas de la partie ; les éliminés y restent. */
      joueurs: JoueurSauter[];
      souffle: SouffleSauter | null;
    } & BombeSauter)
  | {
      etape: "resultats";
      /** Du 1er au dernier. `sangFroid` : mots trouvés en pleine panique. */
      classement: { joueurId: IdJoueur; mots: number; plusLong: string; sangFroid: number }[];
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. */
export type VueTelephoneCaVaSauter =
  | { etape: "intro"; regle: string }
  | ({
      etape: "jeu";
      /** Vrai : à moi de taper. */
      aMoi: boolean;
      /** Combien de passages avant moi : 1 = je suis le prochain ; `null` si éliminé (ou, à l’entraînement, déjà passé). */
      avantMoi: number | null;
      /** Ma place finale une fois sauté, sinon `null`. */
      place: number | null;
      mots: number;
      /** Combien de joueurs encore debout. */
      debout: number;
      /** Combien de fois j’ai soufflé sur la bombe depuis que j’ai sauté. */
      souffles: number;
    } & BombeSauter)
  | { etape: "resultats"; rang: number; mots: number; plusLong: string; sangFroid: number; issue: IssueMiniJeu };
