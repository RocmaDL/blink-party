// Types partagés du mini-jeu « Tout pour ma pomme » : un coffre de pièces en chocolat au milieu de la table. On promet à
// voix haute, puis chacun choisit en secret : partager, ou rafler. Un seul qui rafle prend tout ; à plusieurs, ils se
// cognent et ceux qui partagent ramassent ce qui tombe.
// La télé est jouée par Godot : la page lui passe la vue `VueTelePomme` telle quelle. Le serveur envoie ces vues dans
// « miniJeu:vue » et reçoit les messages d’un téléphone dans « miniJeu ». Contrat : game-design/08-contrat-mini-jeu.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_TOUT_POUR_MA_POMME = "tout-pour-ma-pomme";

/** Pièces en chocolat mises dans le coffre pour chaque joueur du groupe. Elles ne sont pas des pièces du plateau. */
export const POMME_PIECES_PAR_JOUEUR = 10;

export type ChoixPomme = "partage" | "rafle";
/** Ce qu’on annonce à tous avant de choisir. N’engage à rien. */
export type PromessePomme = ChoixPomme | "mystere";

/**
 * Coup de théâtre d’une manche, annoncé avant de parler.
 * - `fuite` : pendant le choix, la télé montre combien de mains visent le coffre, sans dire lesquelles. On peut changer d’avis.
 * - `silence` : pas de promesse, et plus un mot à table.
 * - `double` : deux fois plus de pièces.
 */
export type CoupPomme = "fuite" | "silence" | "double";

/** Message d’un téléphone. `manche` : le numéro de la manche à laquelle il répond. */
export type MessagePomme = { manche: number; promesse: PromessePomme } | { manche: number; choix: ChoixPomme };

export interface JoueurPomme {
  joueurId: IdJoueur;
  /** Pièces en chocolat gagnées, jamais négatif. */
  pieces: number;
  /** Nombre de fois où il a raflé, révélées : le chocolat reste sur son pion. */
  rafles: number;
  /** Promesses rompues, révélées. */
  mensonges: number;
}

export interface ManchePomme {
  numero: number;
  /** « Manche 2 », « Dernier coffre ». */
  titre: string;
  /** `table` : un seul coffre pour tous. `duo` : un coffre pour deux ; si le compte est impair, un groupe de trois. */
  format: "table" | "duo";
  coup: CoupPomme | null;
  derniere: boolean;
}

export interface GroupePomme {
  /** Dans l’ordre du cercle. */
  membres: IdJoueur[];
  /** Pièces dans ce coffre. */
  coffre: number;
}

/**
 * Ce qui est arrivé à un coffre.
 * - `partage` : personne n’a raflé, tout est partagé.
 * - `rafle` : un seul a raflé, il a tout.
 * - `bagarre` : plusieurs ont raflé. Eux n’ont rien ; ceux qui ont partagé se partagent la moitié ; le reste va dans la cagnotte.
 */
export interface VerdictPomme extends GroupePomme {
  issue: "partage" | "rafle" | "bagarre";
  /** L’ordre où les cloches se lèvent, choisi pour le suspense. */
  devoiles: { joueurId: IdJoueur; choix: ChoixPomme; promesse: PromessePomme | null; tenue: boolean | null; gain: number }[];
  /** Pièces qui partent dans la cagnotte du prochain coffre de table. */
  reste: number;
}

interface CommunPomme {
  etape: "jeu";
  /**
   * - `annonce` : le coffre arrive, son contenu et le coup de théâtre se montrent.
   * - `parole` : on discute à voix haute, et chacun peut afficher une promesse.
   * - `choix` : partager ou rafler, en secret.
   * - `revelation` : les cloches se lèvent une par une, puis le coffre s’ouvre.
   * - `bilan` : gains, mensonges et classement.
   */
  mode: "annonce" | "parole" | "choix" | "revelation" | "bilan";
  manche: ManchePomme;
  /** Augmente à chaque nouvelle vue : une vue déjà vue n’est pas rejouée. */
  coup: number;
  /** Dans l’ordre du cercle, qui ne change pas de la partie. */
  joueurs: JoueurPomme[];
  groupes: GroupePomme[];
  /** Déjà comptée dans le coffre de table montré : dit seulement ce qui vient des bagarres d’avant. */
  cagnotte: number;
  /** Pièces en plus pour une promesse tenue, à cette manche. Une promesse « mystère » ne rapporte rien et ne ment pas. */
  primes: { partage: number; rafle: number };
  promesses: { joueurId: IdJoueur; promesse: PromessePomme }[];
  /** Coup `fuite`, mode `choix` : mains qui visent le coffre en ce moment. Sinon `null`. */
  fuite: number | null;
  /** Modes `revelation` et `bilan`, un par groupe. Ailleurs vide : rien ne doit y laisser deviner un choix. */
  verdicts: VerdictPomme[];
  /** Fin et durée de ce mode, heure du serveur : Godot cale son animation dessus. */
  finA: number;
  dureeMs: number;
}

/** Vue de la Télé, jouée par Godot. */
export type VueTelePomme =
  | { etape: "intro"; regle: string }
  | (CommunPomme & {
      /** Ceux qui ont choisi, sans dire quoi. */
      ontChoisi: IdJoueur[];
      /** Une phrase courte et drôle pour l’instant présent, écrite par le serveur. */
      phrase: string;
    })
  | {
      etape: "resultats";
      /** Du 1er au dernier. */
      classement: { joueurId: IdJoueur; pieces: number; rafles: number; mensonges: number; plusGrosCoup: number }[];
      issue: IssueMiniJeu;
    };

/** Vue d’un téléphone. */
export type VueTelephonePomme =
  | { etape: "intro"; regle: string }
  | (CommunPomme & {
      moi: JoueurPomme;
      /** Mon groupe dans `groupes`. */
      groupe: number;
      maPromesse: PromessePomme | null;
      /** Mon choix, sur mon téléphone seulement. L’écran ne le montre pas de loin : un voisin regarde. */
      monChoix: ChoixPomme | null;
      /** Mode `revelation` à sa fin, et `bilan` : ce que j’ai gagné dans cette manche. */
      gain: number;
      /** Ce que rapporte chaque issue de mon coffre, pour l’écrire sur les boutons. */
      siTousPartagent: number;
      siSeulARafler: number;
    })
  | { etape: "resultats"; rang: number; pieces: number; rafles: number; mensonges: number; plusGrosCoup: number; issue: IssueMiniJeu };
