// Types partagés du mini-jeu « Ça va sauter » : une bombe passe de joueur en joueur ; trouver un mot qui contient ses
// lettres avant qu’elle saute. Le serveur envoie ces vues dans « miniJeu:vue » et reçoit les messages d’un téléphone
// dans « miniJeu ». Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_CA_VA_SAUTER = "ca-va-sauter";

/** Vies au début d’une manche, au plus : une seule dans une grande table ou si le temps manque. Lire `vies` dans la vue. */
export const SAUTER_VIES = 2;
/** Plafond quand un joueur en regagne. */
export const SAUTER_VIES_MAX = 3;
/** Même si la bombe allait sauter, celui qui la reçoit a toujours au moins ce temps. */
export const SAUTER_TOUR_MIN_MS = 5000;
/** Et plus encore la première fois que la bombe vient chez lui dans la manche, avec des lettres faciles. */
export const SAUTER_PREMIER_TOUR_MIN_MS = 7000;
/** Une bombe qui saute laisse les mêmes lettres au joueur suivant ; après ce nombre d’échecs de suite, elles changent. */
export const SAUTER_ECHECS_MEMES_LETTRES = 2;
/** Longueur maximale de la frappe. */
export const SAUTER_MOT_MAX = 25;
/** Les lettres à employer toutes pour gagner une vie : les douze plus courantes, sinon personne n’y arrive en une partie. */
export const SAUTER_ALPHABET = "ACEILMNORSTU";

/** Pourquoi un mot est refusé. On peut retenter autant de fois qu’on veut avant l’explosion. */
export type RefusSauter = "lettres" | "inconnu" | "deja_dit";

/** Message d’un téléphone. Tout est en majuscules sans accent (A à Z) : le clavier du jeu n’a rien d’autre. */
export type MessageCaVaSauter =
  /** La frappe en cours, montrée en direct à la télé : le mot entier, à chaque lettre (débit limité par le téléphone). */
  | { tour: number; frappe: string }
  /** Le mot proposé. */
  | { tour: number; mot: string };

export interface JoueurSauter {
  joueurId: IdJoueur;
  /** 0 : éliminé de la manche. */
  vies: number;
  /** Place dans la manche une fois éliminé, sinon `null`. */
  place: number | null;
  /** Points de toutes les manches. */
  points: number;
  /** Mots trouvés dans toute la partie. */
  mots: number;
  /** Lettres de `SAUTER_ALPHABET` déjà employées, dans l’ordre alphabétique. */
  lettres: string;
}

/** Ce qui vient de se passer, pour l’animer une fois : `n` change à chaque nouveau fait. */
export type FaitSauter =
  /** `inExtremis` : mot trouvé alors que la flamme était déjà dans la bombe. */
  | { n: number; type: "valide"; joueurId: IdJoueur; mot: string; vie: boolean; inExtremis: boolean }
  | { n: number; type: "refus"; joueurId: IdJoueur; mot: string; raison: RefusSauter }
  /** Aucun mot n’est donné : le joueur suivant garde les mêmes lettres, il pourrait le recopier. */
  | { n: number; type: "boum"; joueurId: IdJoueur; elimine: boolean }
  /** Joueur parti : la bombe passe sans lui coûter de vie. */
  | { n: number; type: "absent"; joueurId: IdJoueur };

/** La mèche de la bombe en cours. Elle brûle sans mentir, mais ne dit pas quand la bombe saute. */
export interface MecheSauter {
  /** Longueur restante à `debutA` : 1 pour une bombe neuve, 0 si la flamme est déjà dans la bombe. */
  reste: number;
  /** Heures du serveur. À `finA`, la flamme entre dans la bombe. Elle saute après, à un moment que personne ne connaît. */
  debutA: number;
  finA: number;
}

/** Longueur de la mèche à cette heure du serveur, de 1 à 0. À 0, la flamme est dans la bombe. */
export function longueurMeche(meche: MecheSauter, maintenant: number): number {
  if (maintenant >= meche.finA || meche.finA <= meche.debutA) return 0;
  return meche.reste * Math.min(1, (meche.finA - maintenant) / (meche.finA - meche.debutA));
}

export interface MancheSauter {
  numero: number;
  /** « Manche 1 », « Dernière manche ». */
  titre: string;
  /** La dernière manche compte double : vrai dès le mode « depart ». Les gains et les points envoyés sont déjà doublés. */
  double: boolean;
}

export interface GainSauter {
  joueurId: IdJoueur;
  gain: number;
  /** Mots trouvés dans cette manche : à 0, la ligne dit « aucun mot ». */
  mots: number;
}

/** Vue de la Télé. L’heure de l’explosion n’y est jamais : personne ne doit la connaître. */
export type VueTeleCaVaSauter =
  | { etape: "intro"; regle: string; exemple: { lettres: string; mot: string } }
  | {
      etape: "jeu";
      /** `depart` : la manche s’annonce. `tour` : quelqu’un cherche. `boum` : la bombe vient de sauter. */
      mode: "depart" | "tour" | "boum";
      manche: MancheSauter;
      /** Augmente à chaque passage de la bombe. */
      tour: number;
      /** Dans l’ordre du cercle, qui ne change pas de la manche ; les éliminés y restent. */
      joueurs: JoueurSauter[];
      actifId: IdJoueur | null;
      /** Les 2 ou 3 lettres à placer, à la suite et dans cet ordre. */
      lettres: string;
      /** Ce que le joueur actif est en train de taper. */
      frappe: string;
      fait: FaitSauter | null;
      /** `null` hors du mode « tour ». */
      meche: MecheSauter | null;
      /** Plus que deux joueurs en vie. */
      duel: boolean;
    }
  | { etape: "manche"; manche: MancheSauter; gagnantId: IdJoueur; joueurs: JoueurSauter[]; gains: GainSauter[]; derniere: boolean }
  | {
      etape: "resultats";
      /** Du 1er au dernier. `sangFroid` : mots trouvés la flamme déjà dans la bombe. */
      classement: { joueurId: IdJoueur; points: number; mots: number; plusLong: string; sangFroid: number }[];
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. */
export type VueTelephoneCaVaSauter =
  | { etape: "intro"; regle: string }
  | {
      etape: "jeu";
      manche: MancheSauter;
      tour: number;
      /** Vrai : le clavier apparaît. */
      aMoi: boolean;
      actifId: IdJoueur | null;
      /** Combien de passages avant moi : 1 = je suis le prochain ; `null` si éliminé. */
      avantMoi: number | null;
      lettres: string;
      vies: number;
      place: number | null;
      points: number;
      /** Lettres de `SAUTER_ALPHABET` déjà employées. */
      lettresFaites: string;
      /** La dernière chose qui m’est arrivée. */
      fait: FaitSauter | null;
      /** La même mèche que la télé, pour tous les téléphones. `null` hors du tour d’un joueur. */
      meche: MecheSauter | null;
      duel: boolean;
    }
  | { etape: "manche"; manche: MancheSauter; place: number; gain: number; mots: number; points: number; derniere: boolean }
  | { etape: "resultats"; rang: number; points: number; mots: number; plusLong: string; sangFroid: number; issue: IssueMiniJeu };
