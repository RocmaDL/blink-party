// Types partagés du mini-jeu « Tout pour ma pomme » : un coffre de pièces en chocolat au milieu de la table. Chacun choisit en
// secret : partager, ou rafler. Personne ne rafle : parts égales. Un seul rafle : il prend tout. Plusieurs raflent : ils perdent
// leur mise, et le coffre va à ceux qui partagent.
// La télé est jouée par Godot : la page lui passe la vue `VueTelePomme` telle quelle. Le serveur envoie ces vues dans
// « miniJeu:vue » et reçoit les messages d’un téléphone dans « miniJeu ». Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_TOUT_POUR_MA_POMME = "tout-pour-ma-pomme";

/** Pièces en chocolat perdues par chaque voleur, quand ils sont plusieurs. Jamais sous zéro. */
export const POMME_MISE = 2;

export type ChoixPomme = "partage" | "rafle";

/** Message d’un téléphone. `manche` : le numéro de la manche à laquelle il répond. */
export interface MessagePomme {
  manche: number;
  choix: ChoixPomme;
}

export interface JoueurPomme {
  joueurId: IdJoueur;
  /** Pièces en chocolat gagnées, jamais négatif. Ce ne sont pas des pièces du plateau. */
  pieces: number;
  /** Nombre de fois où il a raflé, déjà révélées : le chocolat reste sur son pion. */
  rafles: number;
}

export interface ManchePomme {
  numero: number;
  /** « Coffre 2 », « Dernier coffre », « Essai ». */
  titre: string;
  derniere: boolean;
}

/** Une main ouverte à la révélation. */
export interface MainPomme {
  joueurId: IdJoueur;
  choix: ChoixPomme;
  /** `false` : il n’a rien touché. Il compte comme « partage », et sa part reste pour le coffre d’après. */
  aChoisi: boolean;
  /** Quand la cloche se lève, en ms depuis le début du mode `revelation`. */
  leveeMs: number;
  /** Pièces gagnées ou perdues à cette manche. */
  gain: number;
}

/**
 * Ce qui est arrivé au coffre.
 * - `partage` : personne n’a raflé, parts égales.
 * - `rafle` : un seul a raflé, il a tout.
 * - `voleurs` : plusieurs ont raflé, ils perdent leur mise ; ceux qui partagent se partagent le coffre.
 * - `personne` : tout le monde a raflé, chacun perd sa mise et le coffre se referme.
 */
export interface VerdictPomme {
  issue: "partage" | "rafle" | "voleurs" | "personne";
  /** Le verdict en très gros : « Léa rafle tout ! ». */
  titre: string;
  /** Qui a gagné quoi, en une ou deux phrases courtes. */
  detail: string;
  /** Dans l’ordre où les cloches se lèvent : ceux qui partagent d’abord, les voleurs ensuite. */
  mains: MainPomme[];
  /** Pièces qui n’ont pas pu être partagées : elles vont dans le coffre d’après. */
  reste: number;
}

interface CommunPomme {
  etape: "jeu";
  /**
   * - `annonce` : le coffre arrive, son contenu se montre.
   * - `choix` : partager ou rafler, en secret.
   * - `revelation` : les cloches se lèvent une par une.
   * - `bilan` : le verdict, les pièces volent, le total de chacun.
   */
  mode: "annonce" | "choix" | "revelation" | "bilan";
  manche: ManchePomme;
  /** Une manche pour de faux : la télé et les téléphones expliquent chaque geste. */
  entrainement: boolean;
  /** Augmente à chaque nouveau mode : une vue déjà vue n’est pas rejouée. */
  coup: number;
  /** Dans l’ordre du cercle, qui ne change pas de la partie. */
  joueurs: JoueurPomme[];
  /** Pièces dans le coffre. */
  coffre: number;
  /** Dont celles restées de la manche d’avant. */
  report: number;
  /** Ce que perd chaque voleur quand ils sont plusieurs. */
  mise: number;
  /** Mode `choix` : ceux qui ont choisi, sans dire quoi. */
  ontChoisi: IdJoueur[];
  /** Combien de choix on attend, en tout. */
  attendus: number;
  /** Modes `revelation` et `bilan`. Ailleurs `null` : rien ne doit y laisser deviner un choix. */
  verdict: VerdictPomme | null;
  /** Fin et durée de ce mode, heure du serveur : Godot cale son animation dessus. */
  finA: number;
  dureeMs: number;
}

/** Vue de la Télé, jouée par Godot. */
export type VueTelePomme =
  | { etape: "intro"; regle: string }
  | (CommunPomme & {
      /** Une phrase courte pour l’instant présent, écrite par le serveur. */
      phrase: string;
    })
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; pieces: number; rafles: number; plusGrosCoup: number }[];
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. */
export type VueTelephonePomme =
  | { etape: "intro"; regle: string }
  | (CommunPomme & {
      moi: JoueurPomme;
      /** Mon choix, sur mon téléphone seulement. L’écran ne le montre pas de loin : un voisin regarde. */
      monChoix: ChoixPomme | null;
      /** Mode `bilan` : ce que j’ai gagné ou perdu. */
      gain: number;
      /** Ma part si personne ne rafle, pour l’écrire sur le bouton. */
      part: number;
    })
  | { etape: "resultats"; rang: number; pieces: number; rafles: number; plusGrosCoup: number; issue: IssueMiniJeu };
