// Types partagés du mini-jeu « Mème pas peur » : poser un texte sur un mème animé, voter pour ceux des autres, puis donner son
// coup de cœur de la manche.
// Le serveur envoie ces vues dans « miniJeu:vue » ({ miniJeuId, vue }) et reçoit les messages d’un téléphone dans
// « miniJeu » ({ message }). Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { Souvenir } from "../souvenirs.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_MEME_PAS_PEUR = "meme-pas-peur";

/** Longueur maximale du texte d’une zone. Une petite zone en accepte moins (`ZoneMeme.max`). */
export const MEME_TEXTE_MAX = 60;
/** Nombre maximal de zones de texte sur un mème. */
export const MEME_ZONES_MAX = 3;
/** Ce que chaque coup de cœur ajoute au mème qui le reçoit. */
export const MEME_POINTS_COEUR = 200;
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

/** Chaque joueur a toujours son propre modèle, différent de tous les autres. `hasard` : sujet libre ; `theme` : un sujet imposé. */
export type FormatManche = "hasard" | "theme";

export type VoteMeme = "pour" | "bof" | "contre";
/** Points que chaque vote donne au mème. */
export const VOTES_MEME: readonly { vote: VoteMeme; nom: string; points: number }[] = [
  { vote: "pour", nom: "Drôle", points: 100 },
  { vote: "bof", nom: "Bof", points: 50 },
  { vote: "contre", nom: "Pas drôle", points: 0 },
];

/** Message d’un téléphone : un mème, un autre modèle, un vote pour le mème affiché à la télé, ou le coup de cœur de la manche. */
export type MessageMemePasPeur =
  /**
   * `choix` : rang du modèle dans `supports`. `textes` : un par zone, vide si on n’y écrit rien. `secours` : le modèle ne
   * s’est pas chargé, le joueur a écrit sur l’image de secours (une zone en haut, une en bas). `brouillon` : pas encore
   * validé ; le serveur le garde, et le prend si le temps s’arrête avant. Tout vide, il l’efface.
   */
  | { manche: number; choix: number; textes: string[]; secours?: boolean; brouillon?: true }
  /** Demander un autre modèle. `relance` : la combientième de la manche, de 1 à 5 ; un appui en double ne compte pas. */
  | { manche: number; relance: number }
  /** `passage` : rang du mème affiché, dans la manche. */
  | { manche: number; passage: number; vote: VoteMeme }
  /** Coup de cœur de la manche : rang du mème dans la liste `memes`. On peut en changer jusqu’à la fin. */
  | { manche: number; coeur: number };

/** Un mème fini, tel que la télé le montre. */
export interface MemeMontre {
  support: SupportMeme;
  /** Un par zone du support. */
  textes: string[];
}

export interface MancheMeme {
  numero: number;
  /** Nombre de manches de la partie. */
  manches: number;
  /** « Manche 2 », « Essai » à l’entraînement. */
  titre: string;
  /** Entraînement : rien ne compte. */
  essai: boolean;
  format: FormatManche;
  /** Sujet imposé (format `theme`). */
  theme: string | null;
}

/** Un mème dont on connaît l’auteur, les cœurs et les points. */
export interface MemeSigne extends MemeMontre {
  auteurId: IdJoueur;
  coeurs: number;
  points: number;
}

/** `Souvenir.donnees` d’un mème (`genre: "meme"`) : de quoi le redessiner, plus tard et ailleurs. */
export type DonneesMeme = MemeMontre;

/** Le mème d’un souvenir, ou `null` si ses données ne sont pas celles d’un mème (elles sortent d’une base, on ne s’y fie pas). */
export function lireSouvenirMeme({ genre, donnees }: Pick<Souvenir, "genre" | "donnees">): DonneesMeme | null {
  const d = donnees as Partial<DonneesMeme> | null;
  if (genre !== "meme" || typeof d !== "object" || d === null || !Array.isArray(d.textes) || !d.textes.every((t) => typeof t === "string")) return null;
  const s = d.support as Partial<SupportMeme> | undefined;
  const juste = typeof s === "object" && s !== null && typeof s.id === "string" && typeof s.src === "string" && Array.isArray(s.zones) && Number(s.largeur) > 0 && Number(s.hauteur) > 0;
  return juste ? (d as DonneesMeme) : null;
}

/** Numéro du modèle à demander au serveur de jeu (`GET /souvenirs/image/<numéro>`), ou `null` si l’image est déjà sur le site. */
export const modeleDuMeme = ({ support }: DonneesMeme): string | null => (support.credit === null ? null : support.id);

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
      /** Combien de joueurs on attend encore, ceux qui ont fini compris. */
      attendus: number;
      /** Fichiers des mèmes déjà envoyés, à charger d’avance sans les montrer : le premier passage démarre sans attendre. */
      aCharger: Pick<SupportMeme, "src" | "anime">[];
    }
  | {
      etape: "passage";
      /** `lecture` : le modèle, puis ses textes. `vote` : les téléphones votent. `verdict` : les votes et les points, jamais l’auteur. */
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
      verdict: { votes: Record<VoteMeme, number>; points: number } | null;
    }
  /** Tous les mèmes de la manche ensemble : chacun donne son coup de cœur depuis son téléphone. */
  | { etape: "coeur"; manche: MancheMeme; finA: number; dureeMs: number; memes: MemeMontre[]; votes: number; attendus: number }
  /** Les mêmes, à la même place, avec leurs auteurs, leurs cœurs et leurs points. */
  | { etape: "auteurs"; manche: MancheMeme; memes: MemeSigne[] }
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
      /** Le dernier mème validé : on peut le remplacer jusqu’à la fin. */
      envoye: { choix: number; textes: string[]; secours: boolean } | null;
      /** Ce qui est tapé et pas encore validé, tel que le serveur le garde. `null` une fois le mème validé. */
      brouillon: { choix: number; textes: string[] } | null;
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
    }
  | {
      etape: "coeur";
      manche: MancheMeme;
      finA: number;
      dureeMs: number;
      /** Dans l’ordre de la télé. `mien` : son propre mème, à qui il ne peut pas donner son cœur. */
      memes: (MemeMontre & { mien: boolean })[];
      /** Rang du mème qui a son cœur, ou `null`. */
      choix: number | null;
    }
  | {
      etape: "auteurs";
      manche: MancheMeme;
      /** Son mème de la manche : cœurs reçus et points. `null` s’il n’en a pas fait. */
      mien: { coeurs: number; points: number } | null;
      total: number;
    }
  | { etape: "resultats"; rang: number; score: number; memes: number; coeurs: number; issue: IssueMiniJeu };
