// Types partagés du mini-jeu « Blind test » (fiche Q5, catalogue-mini-jeux/02-familles/04-quiz-et-culture.md).
// Le serveur envoie ces vues dans le message « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages d’un téléphone dans « miniJeu » ({ message }). Le web les importe depuis @blink/shared.
// Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";

export const ID_BLIND_TEST = "blind-test";

/** Longueur maximale d’une réponse tapée. */
export const BLIND_TEST_TEXTE_MAX = 60;

/** Message envoyé par un téléphone : une réponse tapée pour la manche en cours (titre ou artiste). */
export interface MessageBlindTest {
  manche: number;
  texte: string;
}

/** Ce que le joueur a trouvé dans la manche : le titre (tous les points), l’artiste (la moitié), ou rien. */
export type TrouveBlindTest = "titre" | "artiste" | null;

/** Extrait à lire par la télé (URL publique d’un fichier audio de 30 s). */
export interface ExtraitBlindTest {
  url: string;
  /** Heure du serveur (ms) à laquelle la lecture commence. */
  debutA: number;
}

export interface MorceauReveleBlindTest {
  titre: string;
  artiste: string;
  pochette: string;
}

/** Vue de la Télé. `prochainExtrait` permet de précharger le fichier avant sa manche. */
export type VueTeleBlindTest =
  | {
      etape: "intro";
      regle: string;
      rappel: boolean;
      /** Nom du catalogue tiré pour cette partie (« Top 100 France »). */
      catalogue: string;
      manches: number;
      prochainExtrait: string | null;
    }
  | {
      etape: "ecoute";
      manche: number;
      manches: number;
      extrait: ExtraitBlindTest;
      /** Fin de l’écoute (ms, horloge du serveur). */
      finA: number;
      /** Ce que chaque joueur a trouvé, sans jamais montrer ses réponses. */
      joueurs: { joueurId: IdJoueur; trouve: TrouveBlindTest }[];
      prochainExtrait: string | null;
    }
  | {
      etape: "revelation";
      manche: number;
      manches: number;
      morceau: MorceauReveleBlindTest;
      /** Fin de la révélation (ms, horloge du serveur). */
      finA: number;
      /** Points de la manche, du meilleur au moins bon. */
      pointsManche: { joueurId: IdJoueur; points: number; trouve: TrouveBlindTest }[];
      prochainExtrait: string | null;
    }
  | {
      etape: "resultats";
      catalogue: string;
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; score: number; titres: number; artistes: number }[];
      manches: number;
      faitsMarquants: string[];
    };

/** Vue d’un téléphone. Jamais la réponse avant la révélation, jamais l’URL de l’extrait. */
export type VueTelephoneBlindTest =
  | { etape: "intro"; regle: string; catalogue: string }
  | {
      etape: "saisie";
      manche: number;
      manches: number;
      finA: number;
      trouve: TrouveBlindTest;
      /** Points acquis dans la manche (la moitié pour l’artiste, tous pour le titre). */
      points: number;
      /** Dernière réponse et son verdict, pour le retour immédiat. */
      dernier: { texte: string; verdict: "titre" | "artiste" | "rate" } | null;
      essais: number;
    }
  | {
      etape: "revelation";
      manche: number;
      manches: number;
      titre: string;
      artiste: string;
      trouve: TrouveBlindTest;
      points: number;
      score: number;
    }
  | { etape: "resultats"; rang: number; score: number; titres: number; artistes: number; manches: number };
