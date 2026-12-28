// Types partagés du mini-jeu « Blind test » (fiche Q5, catalogue-mini-jeux/02-familles/04-quiz-et-culture.md).
// Le serveur envoie ces vues dans le message « miniJeu:vue » ({ miniJeuId, vue }) et reçoit
// les messages d’un téléphone dans « miniJeu » ({ message }). Le web les importe depuis @blink/shared.
// Contrat : game-design/08-contrat-mini-jeu.md. Règles : docs/superpowers/specs/2026-12-28-retours-soiree.md, §10.5.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_BLIND_TEST = "blind-test";

/** Longueur maximale d’une réponse tapée. */
export const BLIND_TEST_TEXTE_MAX = 80;

/**
 * Message envoyé par un téléphone. `texte` : une réponse libre pour l’extrait en cours, titre et artiste dans n’importe quel
 * ordre. `ecrit` : quelqu’un est en train de taper, l’extrait ne se termine pas sous ses doigts.
 */
export type MessageBlindTest = { manche: number; texte: string } | { manche: number; ecrit: true };

/**
 * Les deux moitiés de la réponse. `principal` : le titre ; pour un écran (film, série…), le nom de l’œuvre. `second` :
 * l’artiste ; pour un écran, un petit bonus (l’interprète ou le titre de la chanson).
 */
export type MoitieBlindTest = "principal" | "second";

/** Extrait à lire par la télé (URL publique d’un fichier audio de 30 s). */
export interface ExtraitBlindTest {
  url: string;
  /** Heure du serveur (ms) à laquelle la lecture commence. */
  debutA: number;
}

/** La catégorie, annoncée avant chaque extrait : elle change à chaque fois. */
export interface CategorieBlindTest {
  id: string;
  /** « Années 80 », « Dessin animé ». */
  nom: string;
  /** Ce que le nom ne dit pas : « Chanson française », « Tube international ». */
  precision: string | null;
  /** On devine une œuvre (film, série, émission…) et non une chanson. */
  ecran: boolean;
  /** Ce qu’il faut faire, en une phrase : « Écris le titre et l’artiste. » */
  demande: string;
}

/** Un coup de pouce étiqueté : « Année », « 2013 ». Les lettres sont masquées par le serveur. */
export interface IndiceBlindTest {
  etiquette: string;
  texte: string;
}

/** Ce que tous les écrans savent de l’extrait en cours. */
export interface TourBlindTest {
  /** Numéro de l’extrait, à partir de 1, et nombre d’extraits. */
  manche: number;
  manches: number;
  categorie: CategorieBlindTest;
  /** Un extrait pour s’exercer : rien ne compte. */
  entrainement: boolean;
}

/** Le temps d’un extrait. */
export interface TempsBlindTest {
  /** Fin des réponses (ms, horloge du serveur). Elle recule tant que quelqu’un écrit. */
  finA: number;
  /** Durée de l’extrait quand personne ne la fait reculer, pour la barre de temps. */
  dureeMs: number;
}

/** Ce qu’un joueur a trouvé dans l’extrait. */
export type TrouveBlindTest = Record<MoitieBlindTest, boolean>;

/** La réponse, montrée à la révélation seulement. */
export interface MorceauReveleBlindTest {
  /** Pour un écran : le nom de l’œuvre. Sinon : absent. */
  oeuvre: string | null;
  titre: string;
  artiste: string;
  annee: number;
  pochette: string;
}

/** Une étape de l’entraînement, cochée quand elle est faite. */
export interface PasBlindTest {
  texte: string;
  fait: boolean;
}

/** Vue de la Télé. `prochainExtrait` permet de précharger le fichier avant son tour. */
export type VueTeleBlindTest =
  | {
      etape: "intro";
      regle: string;
      rappel: boolean;
      manches: number;
      /** Quelques catégories de la partie, pour donner envie. */
      categories: string[];
      prochainExtrait: string | null;
    }
  | (TourBlindTest & {
      etape: "annonce";
      /** Début de l’extrait. */
      finA: number;
      /** Réplique à dire pendant l’annonce (jamais pendant l’extrait), ou `null`. */
      voix: string | null;
      prochainExtrait: string | null;
    })
  | (TourBlindTest &
      TempsBlindTest & {
        etape: "ecoute";
        extrait: ExtraitBlindTest;
        /** Joueurs dont on attend une réponse, et combien ont tout trouvé. */
        attendus: number;
        complets: number;
        /** Ce que chaque joueur a trouvé, sans jamais montrer ses réponses. */
        joueurs: { joueurId: IdJoueur; trouve: TrouveBlindTest }[];
        /** Les indices déjà donnés, dans l’ordre. Le nombre total ne change pas : la télé garde leur place. */
        indices: IndiceBlindTest[];
        indicesTotal: number;
        /** Tous les indices, lettres masquées : montrés tout de suite si l’extrait ne se lance pas. On joue quand même. */
        secours: IndiceBlindTest[];
        pas: PasBlindTest[];
        prochainExtrait: string | null;
      })
  | (TourBlindTest & {
      etape: "revelation";
      morceau: MorceauReveleBlindTest;
      /** Fin de la révélation (ms, horloge du serveur). */
      finA: number;
      voix: string | null;
      /** Points de l’extrait, du meilleur au moins bon. */
      pointsManche: { joueurId: IdJoueur; points: number; trouve: TrouveBlindTest }[];
      prochainExtrait: string | null;
    })
  | {
      etape: "classement";
      /** Extraits déjà joués, et en tout. */
      joues: number;
      manches: number;
      finA: number;
      classement: { joueurId: IdJoueur; score: number }[];
      prochainExtrait: string | null;
    }
  | {
      etape: "resultats";
      /** Du 1er au dernier. `titres` compte aussi les œuvres, `artistes` les bonus. */
      classement: { joueurId: IdJoueur; score: number; titres: number; artistes: number }[];
      issue: IssueMiniJeu;
      /** Extraits joués. */
      manches: number;
      faitsMarquants: string[];
    };

/** Une case du téléphone : « Titre », « Artiste », « Film »… Elle se coche et montre ce qui est trouvé. */
export interface CaseBlindTest {
  cle: MoitieBlindTest;
  nom: string;
  /** Un petit plus, pas nécessaire pour finir l’extrait. */
  bonus: boolean;
  /** Ce que ce joueur a trouvé, écrit juste. `null` : pas encore. */
  trouve: string | null;
  points: number;
}

/** Vue d’un téléphone. Jamais la réponse avant la révélation (sauf ce que CE joueur a trouvé), jamais l’URL de l’extrait. */
export type VueTelephoneBlindTest =
  | { etape: "intro"; regle: string; manches: number }
  | (TourBlindTest & { etape: "annonce"; finA: number })
  | (TourBlindTest &
      TempsBlindTest & {
        etape: "saisie";
        cases: CaseBlindTest[];
        /** Tout l’essentiel est trouvé : on attend les autres (le bonus reste permis). */
        complet: boolean;
        /** Points acquis dans l’extrait. */
        points: number;
        /** Dernière réponse et ce qu’elle a donné, pour le retour immédiat. */
        dernier: { texte: string; trouve: MoitieBlindTest[]; presque: MoitieBlindTest | null } | null;
        essais: number;
        /** Les mêmes indices qu’à la télé, à la même heure. */
        indices: IndiceBlindTest[];
        /** Exemple grisé dans le champ : « Indila Dernière danse ». Jamais un morceau de la partie. */
        exemple: string;
        pas: PasBlindTest[];
        attendus: number;
        complets: number;
      })
  | (TourBlindTest & {
      etape: "revelation";
      morceau: Omit<MorceauReveleBlindTest, "pochette">;
      cases: CaseBlindTest[];
      points: number;
      score: number;
    })
  | { etape: "classement"; joues: number; manches: number; rang: number; score: number }
  | { etape: "resultats"; rang: number; score: number; titres: number; artistes: number; manches: number; issue: IssueMiniJeu };
