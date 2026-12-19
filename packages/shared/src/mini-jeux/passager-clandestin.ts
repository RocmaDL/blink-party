// Types partagés du mini-jeu « Passager clandestin ».
// Le serveur envoie ces vues dans « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages d’un téléphone dans « miniJeu » ({ message }).
// Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";

export const ID_PASSAGER_CLANDESTIN = "passager-clandestin";
export const PC_MOT_MAX = 24;

export type RolePassager = "equipage" | "passager";

export type MessagePassagerClandestin =
  | { type: "indice"; mot: string }
  | { type: "vote"; cible: IdJoueur }
  | { type: "deviner"; mot: string };

/** Indices d’un joueur, un par manche jouée ; null = rien envoyé. */
export interface IndicesJoueur {
  joueurId: IdJoueur;
  indices: (string | null)[];
}

export interface Elimine {
  joueurId: IdJoueur;
  role: RolePassager;
  manche: number;
}

export type VueTelePassagerClandestin =
  | { etape: "intro"; regle: string; rappel: boolean }
  | { etape: "indices"; manche: number; finA: number; enJeu: IdJoueur[]; elimines: Elimine[]; ontEnvoye: IdJoueur[]; historique: IndicesJoueur[] }
  /** `egalite` : ex æquo du premier vote pendant le second vote (on ne vote que pour eux) ; null au premier vote. */
  | { etape: "vote"; manche: number; finA: number; enJeu: IdJoueur[]; elimines: Elimine[]; egalite: IdJoueur[] | null; aVote: IdJoueur[]; historique: IndicesJoueur[] }
  | { etape: "revelation"; manche: number; finA: number; voix: { joueurId: IdJoueur; voix: number }[]; elimine: Elimine | null }
  | { etape: "derniereChance"; finA: number; passager: IdJoueur }
  | { etape: "resultats"; mot: string; passager: IdJoueur; gagnant: RolePassager; proposition: string | null; classement: IdJoueur[]; faitsMarquants: string[] };

/** `mot` vaut null pour le passager. Aucune vue ne contient le rôle d’un autre joueur avant `resultats`. */
export type VueTelephonePassagerClandestin =
  | { etape: "intro"; regle: string; role: RolePassager; mot: string | null }
  | { etape: "indices"; manche: number; finA: number; role: RolePassager; mot: string | null; enJeu: boolean; monIndice: string | null }
  | { etape: "vote"; manche: number; finA: number; role: RolePassager; mot: string | null; enJeu: boolean; egalite: boolean; candidats: IdJoueur[]; monVote: IdJoueur | null }
  | { etape: "revelation"; manche: number; role: RolePassager; mot: string | null; elimine: Elimine | null }
  | { etape: "derniereChance"; finA: number; role: RolePassager; mot: string | null; moi: boolean; maProposition: string | null }
  | { etape: "resultats"; rang: number; gagnant: RolePassager; role: RolePassager; mot: string };
