// Créé par « npm run nouveau-mini-jeu » : types partagés du mini-jeu « __NOM__ ».
// Le serveur envoie ces vues dans le message « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages d’un téléphone dans « miniJeu » ({ message }). Le web les importe depuis @blink/shared.
// Contrat : docs/mini-jeux/README.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID___UPPER__ = "__ID__";

// TODO : bornes de la saisie. Le serveur refuse tout ce qui en sort, et le téléphone les affiche.
export const __UPPER___MIN = 1;
export const __UPPER___MAX = 200;

/**
 * Message envoyé par un téléphone.
 * TODO : remplacer par ce que tes joueurs envoient vraiment (un choix, un appui, une position…).
 */
export interface Message__PASCAL__ {
  /** La question à laquelle le joueur répond : une réponse en retard est refusée. */
  manche: number;
  valeur: number;
}

/** Ce que tous les écrans savent de la question en cours. */
export interface Tour__PASCAL__ {
  /** Numéro de la question, à partir de 1. */
  manche: number;
  /** Nombre de questions du jeu ; une seule à l’entraînement. */
  manches: number;
  /** La dernière question compte double, et tout le monde le sait avant d’y répondre. */
  derniere: boolean;
}

/** Vue de la télé : un état par étape. TODO : mettre ici ce que la télé affiche, jamais la bonne réponse avant la fin. */
export type VueTele__PASCAL__ =
  | { etape: "intro"; regle: string; rappel: boolean }
  | (Tour__PASCAL__ & {
      etape: "jeu";
      /** Fin de la question (ms, horloge du serveur) : le seul compte à rebours de l’écran. */
      finA: number;
      nombres: number[];
      /** Qui a déjà répondu, jamais quoi : les autres ne doivent pas le voir. */
      repondus: IdJoueur[];
      attendus: IdJoueur[];
    })
  | (Tour__PASCAL__ & {
      etape: "revelation";
      nombres: number[];
      total: number;
      /** Du plus proche au plus loin. `valeur` et `ecart` valent null pour qui n’a pas répondu. */
      reponses: { joueurId: IdJoueur; valeur: number | null; ecart: number | null; points: number }[];
    })
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; score: number }[];
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. Une vue par joueur : on peut y mettre ce qui est privé. */
export type VueTelephone__PASCAL__ =
  | { etape: "intro"; regle: string }
  | (Tour__PASCAL__ & {
      etape: "saisie";
      finA: number;
      min: number;
      max: number;
      /** Valeur déjà envoyée par ce joueur, ou null. Une seule réponse par question. */
      valeurEnvoyee: number | null;
    })
  | (Tour__PASCAL__ & {
      etape: "revelation";
      total: number;
      ecart: number | null;
      points: number;
      score: number;
    })
  | { etape: "resultats"; rang: number; score: number; issue: IssueMiniJeu };
