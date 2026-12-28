// Types partagés du mini-jeu « La roulette à tartes » : un canon tourne au milieu de la table, chargé de tartes à la
// crème et de confettis dans un ordre que personne ne connaît. À son tour, on vise quelqu’un, ou soi-même pour rejouer.
// La télé est jouée par Godot : la page lui passe la vue `VueTeleRoulette` telle quelle. Le serveur envoie ces vues dans
// « miniJeu:vue » et reçoit les messages d’un téléphone dans « miniJeu ». Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_ROULETTE_A_TARTES = "roulette-a-tartes";

/** Vies au départ de la première manche. La Dernière fournée en donne une seule, deux à trois joueurs. */
export const ROULETTE_VIES = 2;
/** Gadgets en main, au plus. Chaque nouvelle charge en donne un à ceux qui sont encore en jeu. */
export const ROULETTE_GADGETS_MAX = 3;
/** Un éliminé qui devine ce nombre de tirs de suite revient en jeu avec une vie, une seule fois par partie. */
export const ROULETTE_PARIS_POUR_REVENIR = 3;

export type ProjectileRoulette = "tarte" | "confettis";

/**
 * - `loupe` : voir le prochain projectile, sur son téléphone seulement.
 * - `serviette` : regagner une vie, sans dépasser le départ.
 * - `gouteur` : retirer le prochain projectile du canon, en le montrant à tous.
 * - `double_creme` : si le prochain tir est une tarte, elle coûte deux vies.
 * - `ficelle` : la cible passe son prochain tour.
 */
export type GadgetRoulette = "loupe" | "serviette" | "gouteur" | "double_creme" | "ficelle";

/** Message d’un téléphone. `coup` : le numéro de la vue à laquelle il répond. */
export type MessageRoulette =
  /** Joueur actif : viser quelqu’un, soi compris. */
  | { coup: number; cible: IdJoueur }
  /** Joueur actif, avant de viser. `victime` : pour la ficelle seulement. */
  | { coup: number; gadget: GadgetRoulette; victime?: IdJoueur }
  /** Tous les autres, éliminés compris : deviner ce qui va sortir. */
  | { coup: number; pari: ProjectileRoulette };

export interface JoueurRoulette {
  joueurId: IdJoueur;
  vies: number;
  viesMax: number;
  points: number;
  gadgets: GadgetRoulette[];
  /** Ligoté : passera son prochain tour. */
  ficele: boolean;
  /** Tartes reçues dans la manche : la crème reste sur son pion. */
  tartes: number;
  /** Paris justes de suite, pour un éliminé qui peut encore revenir ; sinon `null`. */
  serie: number | null;
}

export interface MancheRoulette {
  numero: number;
  /** « Manche 1 » puis « Dernier tour », « Un tour de table » à grande table, « Dernière fournée » ; « Essai » à l’entraînement. */
  titre: string;
}

export interface VerdictRoulette {
  projectile: ProjectileRoulette;
  tireurId: IdJoueur;
  cibleId: IdJoueur;
  /** Vies perdues par la cible : 0, 1 ou 2. */
  degats: number;
  elimine: boolean;
  /** Confettis sur soi : le tireur rejoue. */
  rejoue: boolean;
  gains: { joueurId: IdJoueur; gain: number }[];
  /** Seulement ceux qui ont parié. */
  paris: { joueurId: IdJoueur; juste: boolean }[];
  /** Un éliminé qui revient grâce à ses paris. */
  revenantId: IdJoueur | null;
}

/** Vue de la Télé, jouée par Godot. L’ordre des projectiles n’y est jamais. */
export type VueTeleRoulette =
  | { etape: "intro"; regle: string }
  | {
      etape: "jeu";
      /**
       * - `charge` : le contenu du canon est montré, puis mélangé.
       * - `choix` : le joueur actif choisit, les autres parient.
       * - `gadget` : un gadget vient de servir.
       * - `tir` : le canon tourne, ralentit et s’arrête sur la cible.
       * - `verdict` : tarte ou confettis.
       */
      mode: "charge" | "choix" | "gadget" | "tir" | "verdict";
      manche: MancheRoulette;
      /** Augmente à chaque nouvelle vue : une vue déjà vue n’est pas rejouée. */
      coup: number;
      /** Dans l’ordre du cercle, qui ne change pas de la partie. */
      joueurs: JoueurRoulette[];
      actifId: IdJoueur;
      /** Mode `choix` : la cible est choisie, en secret. On n’attend plus que les derniers paris. */
      cibleChoisie: boolean;
      /** Mode `charge` : ce qu’il y a dedans. Ailleurs `null` : à chacun de compter. */
      charge: { tartes: number; confettis: number } | null;
      /** Projectiles encore dans le canon. */
      restants: number;
      cibleId: IdJoueur | null;
      /** Mode `gadget`. `montre` : ce qui est sorti, pour le goûteur seulement. */
      gadget: { type: GadgetRoulette; victimeId: IdJoueur | null; montre: ProjectileRoulette | null } | null;
      /** Le prochain tir compte double s’il est à la crème. */
      doubleCreme: boolean;
      verdict: VerdictRoulette | null;
      /** Ceux qui ont déjà parié, sans dire quoi. */
      parieurs: IdJoueur[];
      /** Combien de paris le tir attend. */
      attendus: number;
      /** Une phrase courte et drôle pour l’instant présent, écrite par le serveur. */
      phrase: string;
      /** Fin et durée de ce mode, heure du serveur : Godot cale son animation dessus. */
      finA: number;
      dureeMs: number;
    }
  | { etape: "manche"; manche: MancheRoulette; gagnantId: IdJoueur; joueurs: JoueurRoulette[]; gains: { joueurId: IdJoueur; gain: number }[]; derniere: boolean; finA: number; dureeMs: number }
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; points: number; tartesRecues: number; tartesDonnees: number; parisJustes: number }[];
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. */
export type VueTelephoneRoulette =
  | { etape: "intro"; regle: string }
  | {
      etape: "jeu";
      mode: "charge" | "choix" | "gadget" | "tir" | "verdict";
      manche: MancheRoulette;
      coup: number;
      actifId: IdJoueur;
      /** Comme à la télé : le tireur a choisi, les derniers paris tombent. */
      cibleChoisie: boolean;
      moi: JoueurRoulette;
      /** Vrai : à moi de choisir. Les cibles permises, dans l’ordre du cercle, moi en dernier. */
      aMoi: boolean;
      cibles: IdJoueur[];
      /** Ce que ma loupe a montré ; `null` si je n’ai pas regardé ce projectile. */
      vu: ProjectileRoulette | null;
      /** Mode `choix`, quand ce n’est pas à moi : mon pari. */
      pari: ProjectileRoulette | null;
      peutParier: boolean;
      finA: number;
      dureeMs: number;
      /** Mode `verdict` : ce que j’ai gagné sur ce coup. */
      gain: number;
      /** Comme à la télé, au même moment : vies et ficelles de tous, cible, gadget qui vient de servir, verdict. */
      joueurs: JoueurRoulette[];
      cibleId: IdJoueur | null;
      gadget: { type: GadgetRoulette; victimeId: IdJoueur | null; montre: ProjectileRoulette | null } | null;
      doubleCreme: boolean;
      verdict: VerdictRoulette | null;
      /** Points gagnés si je me vise et que ce sont des confettis : à écrire sur le bouton « Moi ». */
      gainSoi: number;
      /** Faux quand la fin est trop proche : un gadget rendrait tout son temps au joueur actif. */
      gadgetsPermis: boolean;
    }
  | { etape: "manche"; manche: MancheRoulette; place: number; gain: number; points: number; derniere: boolean }
  | { etape: "resultats"; rang: number; points: number; tartesRecues: number; tartesDonnees: number; parisJustes: number; issue: IssueMiniJeu };
