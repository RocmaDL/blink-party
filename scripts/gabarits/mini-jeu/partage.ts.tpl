// Créé par « npm run nouveau-mini-jeu » : types partagés du mini-jeu « __NOM__ ».
// Le serveur envoie ces vues dans le message « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages d’un téléphone dans « miniJeu » ({ message }). Le web les importe depuis @blink/shared.
// Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";

export const ID___UPPER__ = "__ID__";

// TODO : bornes de la saisie. Le serveur refuse tout ce qui en sort.
export const __UPPER___MIN = 1;
export const __UPPER___MAX = 100;

/**
 * Message envoyé par un téléphone.
 * TODO : remplacer par ce que vos joueurs envoient vraiment (un choix, un appui, une position…).
 */
export interface Message__PASCAL__ {
  valeur: number;
}

/** Vue de la Télé : un état par étape. TODO : ajouter ce qu’il faut afficher. */
export type VueTele__PASCAL__ =
  | { etape: "intro"; regle: string; rappel: boolean }
  | {
      etape: "jeu";
      /** Fin de la phase de jeu (ms, horloge du serveur). */
      finA: number;
      /** Qui a déjà répondu (jamais la valeur : les autres ne doivent pas la voir). */
      repondus: IdJoueur[];
      attendus: IdJoueur[];
    }
  | {
      etape: "resultats";
      cible: number;
      /** Du 1er au dernier. `valeur` et `ecart` valent null pour qui n’a pas répondu. */
      classement: { joueurId: IdJoueur; valeur: number | null; ecart: number | null }[];
      faitsMarquants: string[];
    };

/** Vue d’un téléphone. Une vue par joueur : on peut y mettre ce qui est privé. */
export type VueTelephone__PASCAL__ =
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
      cible: number;
      maReponse: number | null;
      ecart: number | null;
    };
