// Types partagés du mini-jeu « Passager clandestin ».
// Le serveur envoie ces vues dans le message « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages d’un téléphone dans « miniJeu » ({ message }). Le web les importe depuis @blink/shared.
// Règle : docs/superpowers/specs/2026-12-19-passager-clandestin-design.md. Contrat : docs/mini-jeux/README.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_PASSAGER_CLANDESTIN = "passager-clandestin";
/** Longueur maximale d’un indice ou d’un mot deviné. */
export const PC_MOT_MAX = 24;

export type RolePassager = "equipage" | "passager";

/**
 * Message d’un téléphone. `numero` : la manche visée (compteur de la partie, jamais affiché) ; un message en retard est
 * refusé. Un indice est un seul mot ; le mot deviné à la dernière chance peut avoir des espaces (« sac à dos »).
 */
export type MessagePassagerClandestin = { numero: number; indice: string } | { numero: number; vote: IdJoueur } | { numero: number; devine: string };

/** Ce que tous les écrans savent de la manche en cours. Le nombre de traversées n’est jamais annoncé. */
export interface EnTetePassager {
  /** Compteur des manches de la partie : le repère des messages. */
  numero: number;
  /** Traversée en cours, à partir de 1 : un mot et un passager par traversée. */
  traversee: number;
  /** Manche de la traversée, de 1 à 3. */
  manche: number;
  /** Cette manche est la dernière de la partie : elle clôt la traversée, qui compte double. */
  derniere: boolean;
}

/** Un joueur éliminé de la traversée, et son rôle, révélé à l’élimination. */
export interface ElimineTraversee {
  joueurId: IdJoueur;
  role: RolePassager;
}

/** Les indices d’un joueur dans la traversée : ceux des manches finies, puis celui de la manche quand il est montré. */
export interface IndicesJoueur {
  joueurId: IdJoueur;
  /** null : rien envoyé à cette manche. */
  indices: (string | null)[];
}

export type VueTelePassagerClandestin =
  | { etape: "intro"; regle: string; rappel: boolean }
  | (EnTetePassager & {
      etape: "indices";
      finA: number;
      dureeMs: number;
      /** Les joueurs encore à bord, avec les indices des manches finies. */
      enJeu: IndicesJoueur[];
      elimines: ElimineTraversee[];
      /** Qui a envoyé son indice, jamais lequel. */
      ontEnvoye: IdJoueur[];
    })
  | (EnTetePassager & {
      etape: "vote";
      finA: number;
      dureeMs: number;
      /** Second vote, entre les ex æquo seulement. */
      second: boolean;
      /** Dans l’ordre où la télé les dévoile, un par un ; l’indice de la manche est le dernier de chaque liste. */
      enJeu: IndicesJoueur[];
      candidats: IdJoueur[];
      elimines: ElimineTraversee[];
      /** Qui a voté, jamais pour qui. */
      ontVote: IdJoueur[];
    })
  | (EnTetePassager & {
      etape: "revelation";
      /** Voix reçues, de la plus forte à la plus faible. */
      voix: { joueurId: IdJoueur; voix: number }[];
      /** null : égalité, ou personne n’a voté. */
      elimine: ElimineTraversee | null;
      egalite: boolean;
    })
  | (EnTetePassager & { etape: "chance"; finA: number; dureeMs: number; passager: IdJoueur })
  | (EnTetePassager & {
      etape: "bilan";
      mot: string;
      passager: IdJoueur;
      gagnant: RolePassager;
      /** Comment la traversée s’est finie, en une phrase. */
      raison: string;
      /** Le mot tenté à la dernière chance, ou null. */
      proposition: string | null;
      /** Tous les joueurs : points gagnés à cette traversée et total, du meilleur total au moins bon. */
      points: { joueurId: IdJoueur; gain: number; total: number }[];
    })
  | { etape: "resultats"; classement: { joueurId: IdJoueur; score: number }[]; issue: IssueMiniJeu };

/** `mot` vaut null pour le passager. Aucune vue ne dit le rôle d’un autre joueur avant son élimination ou le bilan. */
export interface RoleTelephone {
  role: RolePassager;
  mot: string | null;
  /** Encore à bord : il donne un indice et vote. */
  enJeu: boolean;
}

export type VueTelephonePassagerClandestin =
  | { etape: "intro"; regle: string }
  | (EnTetePassager &
      RoleTelephone & {
        etape: "indices";
        finA: number;
        dureeMs: number;
        monIndice: string | null;
        /** Passager seulement : des mots vagues pour bluffer. Vide pour l’équipage. */
        idees: string[];
      })
  | (EnTetePassager &
      RoleTelephone & {
        etape: "vote";
        finA: number;
        dureeMs: number;
        second: boolean;
        /** Pour qui on peut voter (soi exclu), avec l’indice de la manche. */
        candidats: { joueurId: IdJoueur; indice: string | null }[];
        monVote: IdJoueur | null;
      })
  | (EnTetePassager & RoleTelephone & { etape: "revelation"; elimine: ElimineTraversee | null; egalite: boolean })
  | (EnTetePassager & RoleTelephone & { etape: "chance"; finA: number; dureeMs: number; passager: IdJoueur; moi: boolean; maProposition: string | null })
  | (EnTetePassager & RoleTelephone & { etape: "bilan"; motSecret: string; gagnant: RolePassager; raison: string; gain: number; total: number })
  | { etape: "resultats"; rang: number; score: number; issue: IssueMiniJeu };
