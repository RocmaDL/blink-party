// Types partagés du mini-jeu « Grand quiz » : vues de la télé et des téléphones, message d’un téléphone.
// Le serveur envoie ces vues dans « miniJeu:vue » ({ miniJeuId, vue }) et reçoit les messages dans « miniJeu » ({ message }).
// Les questions elles-mêmes restent sur le serveur : le web n’en importe aucune. Contrat : docs/mini-jeux/README.md.

import type { IdJoueur } from "../protocole.js";
import type { IssueMiniJeu } from "./issue.js";

export const ID_GRAND_QUIZ = "grand-quiz";

/** Temps laissé pour répondre à une question (ms). */
export const GRAND_QUIZ_REPONSE_MS = 15_000;

/** Une des quatre réponses : un texte, ou un drapeau (code ISO 3166-1 alpha-2 en minuscules). */
export type ChoixQuiz = { texte: string } | { drapeau: string };

/** Ce que la télé montre avec l’énoncé : rien de plus, un drapeau, un pays sur la carte (code ISO numérique) ou un calcul. */
export type SupportQuiz = { forme: "texte" } | { forme: "drapeau"; iso2: string } | { forme: "carte"; numerique: string } | { forme: "calcul" };

export type IndexChoixQuiz = 0 | 1 | 2 | 3;

/** Message d’un téléphone : la réponse choisie, pour la question `question` (une réponse en retard est ignorée). */
export interface MessageGrandQuiz {
  reponse: IndexChoixQuiz;
  question: number;
}

/** Ce que tous les écrans savent de la question en cours. `total` : nombre de questions du jeu (1 à l’entraînement). */
interface TeteQuestionQuiz {
  numero: number;
  total: number;
  /** Nom affiché de la catégorie : « Drapeaux », « Maths »… */
  categorie: string;
  niveau: "facile" | "moyen" | "difficile";
}

interface QuestionPosee extends TeteQuestionQuiz {
  enonce: string;
  support: SupportQuiz;
  choix: [ChoixQuiz, ChoixQuiz, ChoixQuiz, ChoixQuiz];
}

export interface GainQuiz {
  joueurId: IdJoueur;
  juste: boolean;
  points: number;
  /** Temps de réponse depuis l’ouverture de la question, ou null sans réponse. */
  ms: number | null;
}

export type VueTeleGrandQuiz =
  | { etape: "intro"; regle: string; rappel: boolean }
  | (TeteQuestionQuiz & { etape: "annonce" })
  | (QuestionPosee & {
      etape: "question";
      /** Heure du serveur (ms) : ouverture et fermeture de la question, bornée par la fin du jeu. */
      ouverteA: number;
      fermeA: number;
      /** Qui a déjà répondu, jamais quoi ; qui est encore attendu (présents seulement). */
      repondus: IdJoueur[];
      attendus: IdJoueur[];
    })
  | (QuestionPosee & {
      etape: "revelation";
      bonne: IndexChoixQuiz;
      /** Un par joueur du mini-jeu. Aucun point à l’entraînement. */
      gains: GainQuiz[];
      /** Le plus rapide des justes, ou null. */
      plusRapide: IdJoueur | null;
      /** Points cumulés, du premier au dernier. */
      totaux: { joueurId: IdJoueur; points: number }[];
    })
  | {
      etape: "resultats";
      /** Du premier au dernier. */
      classement: { joueurId: IdJoueur; points: number }[];
      /** Points de chacun, question par question. */
      tableau: { joueurId: IdJoueur; points: number[] }[];
      issue: IssueMiniJeu;
    };

export type VueTelephoneGrandQuiz =
  | { etape: "intro"; regle: string }
  | { etape: "attente"; numero: number; total: number; categorie: string }
  | {
      etape: "question";
      numero: number;
      total: number;
      categorie: string;
      enonce: string;
      choix: [ChoixQuiz, ChoixQuiz, ChoixQuiz, ChoixQuiz];
      /** Mêmes heures que la télé : la barre du minuteur dure fermeA − ouverteA. */
      ouverteA: number;
      fermeA: number;
      /** Jamais la bonne réponse ici : seulement ce que ce joueur a choisi. */
      maReponse: IndexChoixQuiz | null;
    }
  /** `cumul` : ses points cumulés. */
  | { etape: "revelation"; bonne: IndexChoixQuiz; maReponse: IndexChoixQuiz | null; juste: boolean; points: number; cumul: number }
  | { etape: "resultats"; rang: number; cumul: number; issue: IssueMiniJeu };
