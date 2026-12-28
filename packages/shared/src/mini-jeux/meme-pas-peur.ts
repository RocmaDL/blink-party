// Types partagés du mini-jeu « Mème pas peur » : poser un texte sur un mème animé, puis voter pour ceux des autres.
// Le serveur envoie ces vues dans « miniJeu:vue » ({ miniJeuId, vue }) et reçoit les messages d’un téléphone dans
// « miniJeu » ({ message }). Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_MEME_PAS_PEUR = "meme-pas-peur";

/** Longueur maximale du texte d’une zone. Une petite zone en accepte moins (`ZoneMeme.max`). */
export const MEME_TEXTE_MAX = 60;
/** Nombre maximal de zones de texte sur un mème. */
export const MEME_ZONES_MAX = 3;
/** Un mème que toute la table aime. Les « contre » effacent des « pour », et un mème rapporte 0 au pire. */
export const MEME_POINTS_MAX = 1000;
/** Ce que chaque coup de cœur ajoute au mème qui le reçoit. */
export const MEME_POINTS_COEUR = 10;
/** Autres modèles qu’un joueur peut demander à chaque manche, en plus du premier. */
export const MEME_RELANCES_MAX = 5;
/** Dossier public des images de secours (`apps/web/public`) : `<id>.webp`, 1200 × 800, sans exception. */
export const MEME_DOSSIER_IMAGES = "/mini-jeux/meme-pas-peur";

/** Où écrire sur un mème. Positions et tailles en % du support. */
export interface ZoneMeme {
  /** Ce que voit le joueur : « En haut », « Sur la pancarte ». */
  nom: string;
  x: number;
  y: number;
  /** Largeur. */
  l: number;
  /** Hauteur. */
  h: number;
  max: number;
  /** `clair` : blanc à contour sombre, sur l’image. `sombre` : sur un fond blanc. */
  encre: "clair" | "sombre";
  /** Bord où le texte s’appuie : il grandit vers l’autre. */
  ancre: "haut" | "centre" | "bas";
}

/** Ce sur quoi on écrit : une boucle animée ou une image. */
export interface SupportMeme {
  id: string;
  /** Ce qu’on voit, pour un lecteur d’écran. */
  alt: string;
  /** Une vidéo muette en boucle, sinon une image. */
  anime: boolean;
  src: string;
  largeur: number;
  hauteur: number;
  zones: ZoneMeme[];
  /** Site à créditer. `null` : une image du domaine public servie par le jeu. */
  credit: "imgflip.com" | null;
  /** Image du jeu, à montrer si `src` ne se charge pas. */
  secours: { src: string; alt: string } | null;
}

/**
 * Ce qui change d’une manche à l’autre. Chaque joueur a toujours son propre modèle, différent de tous les autres :
 * - `hasard` : sujet libre ;
 * - `theme` : un sujet imposé ;
 * - `finale` : sujet libre, et les points comptent double.
 */
export type FormatManche = "hasard" | "theme" | "finale";

/** `coeur` vaut un « pour », et rapporte à celui qui le donne la moitié des points du mème. Un seul par manche. */
export type VoteMeme = "coeur" | "pour" | "bof" | "contre";
export const VOTES_MEME: readonly { vote: VoteMeme; nom: string; compte: 1 | 0 | -1 }[] = [
  { vote: "coeur", nom: "Coup de cœur", compte: 1 },
  { vote: "pour", nom: "Pour", compte: 1 },
  { vote: "bof", nom: "Bof", compte: 0 },
  { vote: "contre", nom: "Contre", compte: -1 },
];

/** Message d’un téléphone : un mème, un autre modèle, ou un vote pour le mème affiché à la télé. */
export type MessageMemePasPeur =
  /**
   * `choix` : rang du modèle dans `supports`. `textes` : un par zone, vide si on n’y écrit rien. `secours` : le modèle ne
   * s’est pas chargé, le joueur a écrit sur l’image de secours (une zone en haut, une en bas).
   */
  | { manche: number; choix: number; textes: string[]; secours?: boolean }
  /** Demander un autre modèle. `relance` : la combientième de la manche, de 1 à 5 ; un appui en double ne compte pas. */
  | { manche: number; relance: number }
  /** `passage` : rang du mème affiché, dans la manche. */
  | { manche: number; passage: number; vote: VoteMeme };

/** Un mème fini, tel que la télé le montre. */
export interface MemeMontre {
  support: SupportMeme;
  /** Un par zone du support. */
  textes: string[];
}

export interface MancheMeme {
  numero: number;
  /** « Manche 2 », « Finale », « Prolongations ». */
  titre: string;
  format: FormatManche;
  /** Sujet imposé (format `theme`). */
  theme: string | null;
}

/** Un mème dont on connaît l’auteur et les points. */
export interface MemeSigne extends MemeMontre {
  auteurId: IdJoueur;
  points: number;
}

/** Vue de la Télé. */
export type VueTeleMemePasPeur =
  | { etape: "intro"; regle: string; exemple: MemeMontre }
  | {
      etape: "ecriture";
      manche: MancheMeme;
      finA: number;
      dureeMs: number;
      /** Le meilleur mème jusqu’ici ; à la première manche, un exemple. */
      modele: MemeMontre & { auteurId: IdJoueur | null; points: number };
      joueurs: { joueurId: IdJoueur; pret: boolean; total: number }[];
      /** Fichiers des mèmes déjà envoyés, à charger d’avance sans les montrer : le premier passage démarre sans attendre. */
      aCharger: Pick<SupportMeme, "src" | "anime">[];
    }
  | {
      etape: "passage";
      /** `lecture` : le modèle, puis ses textes. `vote` : les téléphones votent. `verdict` : l’auteur et les points. */
      mode: "lecture" | "vote" | "verdict";
      manche: MancheMeme;
      passage: number;
      passages: number;
      meme: MemeMontre;
      /** Le support du mème suivant, à charger d’avance. */
      suivant: SupportMeme | null;
      /** Fin du vote (mode `vote`), sinon `null`. */
      finA: number | null;
      dureeMs: number;
      /** Combien ont voté, sur combien : jamais qui, pour ne pas trahir l’auteur. */
      votes: number;
      attendus: number;
      verdict: { auteurId: IdJoueur; points: number; votes: { joueurId: IdJoueur; vote: VoteMeme }[] } | null;
    }
  /** Les meilleurs mèmes de la partie, du troisième au premier. */
  | { etape: "podium"; rang: number; meme: MemeSigne; suivant: SupportMeme | null }
  | {
      etape: "resultats";
      meilleur: MemeSigne | null;
      /** Du 1er au dernier. `memes` : nombre de mèmes faits. `coeurs` : coups de cœur reçus. */
      classement: { joueurId: IdJoueur; score: number; memes: number; coeurs: number }[];
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. */
export type VueTelephoneMemePasPeur =
  | { etape: "intro"; regle: string }
  | {
      etape: "ecriture";
      manche: MancheMeme;
      finA: number;
      dureeMs: number;
      /** Les modèles déjà vus par ce joueur, du premier au plus récent. */
      supports: SupportMeme[];
      /** Combien d’autres il peut encore demander. */
      relances: number;
      /** Le prochain, à charger d’avance sans le montrer : la relance est immédiate. */
      prochain: SupportMeme | null;
      /** Le dernier mème reçu par le serveur : on peut le remplacer jusqu’à la fin. */
      envoye: { choix: number; textes: string[]; secours: boolean } | null;
      /** Tous les autres ont fini : le temps vient d’être raccourci pour ce joueur. */
      dernier: boolean;
    }
  | { etape: "lecture"; manche: MancheMeme; passage: number; passages: number; mien: boolean }
  | {
      etape: "vote";
      manche: MancheMeme;
      passage: number;
      passages: number;
      finA: number;
      dureeMs: number;
      /** Ce que dit le mème affiché à la télé, pour un lecteur d’écran et pour le bot. L’écran, lui, renvoie à la télé. */
      textes: string[];
      alt: string;
      /** C’est le mème de ce joueur : son vote ne compte pas, il brouille les pistes. */
      mien: boolean;
      /** Son coup de cœur de la manche est-il encore à donner ? */
      coeur: boolean;
      vote: VoteMeme | null;
    }
  | {
      etape: "verdict";
      manche: MancheMeme;
      passage: number;
      passages: number;
      mien: boolean;
      vote: VoteMeme | null;
      /** Points du mème. */
      points: number;
      /** Ce que ce joueur vient de gagner, 0 au pire : son mème, ou la moitié de celui qui a eu son coup de cœur. */
      gain: number;
      total: number;
    }
  | { etape: "podium"; rang: number; mien: boolean }
  | { etape: "resultats"; rang: number; score: number; memes: number; issue: IssueMiniJeu };
