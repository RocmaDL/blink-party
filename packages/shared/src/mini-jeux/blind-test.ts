// Types partagés du mini-jeu « Blind test » (fiche Q5, catalogue-mini-jeux/02-familles/04-quiz-et-culture.md).
// Le serveur envoie ces vues dans le message « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages d’un téléphone dans « miniJeu » ({ message }). Le web les importe depuis @blink/shared.
// Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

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

/**
 * Le moment de la partie : première série, seconde série (autre catalogue, points doubles, écoute plus courte), puis un
 * dernier extrait aux points triples. Le nombre d’extraits dépend de la vitesse des joueurs : il n’est pas annoncé.
 */
export type SerieBlindTest = "premiere" | "double" | "finale";

/** Ce que tous les écrans savent de l’extrait en cours. */
export interface TourBlindTest {
  /** Numéro de l’extrait, à partir de 1. */
  manche: number;
  mode: SerieBlindTest;
  /** Les points sont multipliés par 1, 2 ou 3. */
  fois: number;
}

/** Vue de la Télé. `prochainExtrait` permet de précharger le fichier avant sa manche. */
export type VueTeleBlindTest =
  | {
      etape: "intro";
      regle: string;
      rappel: boolean;
      /** Les deux catalogues de la partie, dans l’ordre des séries (« Top 100 France »). */
      catalogues: string[];
      prochainExtrait: string | null;
    }
  | (TourBlindTest & {
      etape: "ecoute";
      extrait: ExtraitBlindTest;
      /** Durée et fin de l’écoute (ms, horloge du serveur). */
      ecouteMs: number;
      finA: number;
      /** Heure à laquelle la télé montre l’indice à tout le monde. */
      indiceA: number;
      /** Ce que chaque joueur a trouvé, sans jamais montrer ses réponses. */
      joueurs: { joueurId: IdJoueur; trouve: TrouveBlindTest }[];
      /**
       * Lettres cachées, jamais le titre entier : le coup de pouce de la seconde moitié de l’écoute. Si l’extrait ne se
       * lance pas, la télé les montre tout de suite, et on joue quand même.
       */
      indice: { titre: string; artiste: string };
      prochainExtrait: string | null;
    })
  | (TourBlindTest & {
      etape: "revelation";
      morceau: MorceauReveleBlindTest;
      /** Fin de la révélation (ms, horloge du serveur). */
      finA: number;
      /** Points de la manche, du meilleur au moins bon. */
      pointsManche: { joueurId: IdJoueur; points: number; trouve: TrouveBlindTest }[];
      prochainExtrait: string | null;
    })
  | {
      etape: "classement";
      /** La série qui vient, son catalogue et ce que valent ses points. */
      mode: SerieBlindTest;
      fois: number;
      catalogue: string;
      classement: { joueurId: IdJoueur; score: number }[];
      prochainExtrait: string | null;
    }
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; score: number; titres: number; artistes: number }[];
      issue: IssueMiniJeu;
      /** Extraits joués. */
      manches: number;
      faitsMarquants: string[];
    };

/** Vue d’un téléphone. Jamais la réponse avant la révélation, jamais l’URL de l’extrait. */
export type VueTelephoneBlindTest =
  | { etape: "intro"; regle: string; catalogues: string[] }
  | (TourBlindTest & {
      etape: "saisie";
      ecouteMs: number;
      finA: number;
      trouve: TrouveBlindTest;
      /** Points acquis dans la manche (la moitié pour l’artiste, tous pour le titre). */
      points: number;
      /** Dernière réponse et son verdict, pour le retour immédiat. */
      dernier: { texte: string; verdict: "titre" | "artiste" | "rate" } | null;
      essais: number;
      /** Le même indice qu’à la télé, envoyé à la même heure : `null` avant. */
      indice: { titre: string; artiste: string } | null;
    })
  | (TourBlindTest & {
      etape: "revelation";
      titre: string;
      artiste: string;
      trouve: TrouveBlindTest;
      points: number;
      score: number;
    })
  | { etape: "classement"; mode: SerieBlindTest; fois: number; catalogue: string; rang: number; score: number }
  | { etape: "resultats"; rang: number; score: number; titres: number; artistes: number; manches: number; issue: IssueMiniJeu };
