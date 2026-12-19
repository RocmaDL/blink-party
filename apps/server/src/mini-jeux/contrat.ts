// Contrat de mini-jeu : game-design/08-contrat-mini-jeu.md (sections 5 et 6), repris tel quel.
// Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte. Il ne touche jamais aux pièces, Blinks, objets ni au plateau.

import type { Schema } from "./schema.js";

export type { Schema } from "./schema.js";

export type IdJoueur = string;
export type Traductions = { fr: string; en?: string };

export type Besoin = "audioTele" | "saisieTexte" | "camera" | "micro" | "capteurs";

/** Version du contrat visée par la déclaration (absent = jeu écrit avant le contrat v1, toujours accepté). */
export const VERSION_CONTRAT = 1;

/** Politique d’absents : un joueur déconnecté est classé « dernier » (défaut) ou garde sa « valeur par défaut ». */
export type PolitiqueAbsent = "dernier" | "valeur_par_defaut";

export interface DeclarationMiniJeu {
  /** Version du contrat de mini-jeu visée. Mettre `1` pour tout nouveau jeu. */
  contrat?: 1;
  /**
   * Ce que devient un joueur absent. Le moteur classe toujours les joueurs partis (et non revenus) en fin de
   * classement ; `"valeur_par_defaut"` déclare que le jeu leur applique une réponse neutre avant de classer.
   * Défaut : `"dernier"`.
   */
  absent?: PolitiqueAbsent;
  id: string;
  nom: Traductions;
  regleEnUnePhrase: Traductions;
  rappelEnUnePhrase: Traductions;
  /** ≥ 3 */
  joueursMin: number;
  /** ≤ 8 */
  joueursMax: number;
  /** Durée de la phase jeu, ≤ 150 s nominale. */
  dureeJeuSecondes: number;
  /** Intro et résultats compris, ≤ 240 s. */
  dureeMaxSecondes: number;
  retourAutorise: boolean;
  regleDepartage: Traductions;
  besoins: Besoin[];
  contenuRenouvelable: boolean;
  sourceContenu?: string;
  etiquettes?: string[];
}

export interface JoueurMiniJeu {
  id: IdJoueur;
  pseudo: string;
  /** Identifiant d’astre (la DA fournit les images). */
  avatar: string;
  /** Identifiant de couleur. */
  couleur: string;
  connecte: boolean;
}

/** Minuteur annulable. */
export interface MinuteurMiniJeu {
  annuler(): void;
}

/** Hasard dérivé de la graine du tour : seule source d’aléa autorisée (jamais `Math.random`). */
export interface AleaMiniJeu {
  /** Réel dans [0, 1[. */
  suivant(): number;
  /** Entier dans [min, max] inclus. */
  entier(min: number, max: number): number;
  /** Un élément au hasard (liste non vide). */
  choisir<T>(liste: readonly T[]): T;
}

export interface ContexteMiniJeu {
  /** Joueurs présents au lancement. */
  joueurs: JoueurMiniJeu[];
  /** Classement général, du 1er au dernier (information : jamais pour modifier le résultat). */
  classementActuel: IdJoueur[];
  nombreJoueurs: number;
  /** Entier de 32 bits : tout hasard du mini-jeu en dérive. */
  graine: number;
  /** `sonTele` : réglage réel de la partie (la télé joue-t-elle les sons ?). */
  reglages: { sonTele: boolean; difficulte?: "facile" | "normal" };
  langue: "fr" | "en";
  numeroTour: number;
  toursTotal: number;
  /** Déjà joué dans cette partie : règle en une phrase au lieu de la démonstration. */
  dejaJoue: boolean;
  /**
   * Horloge de la partie. `apres` renvoie un minuteur annulable (l’ignorer reste permis). Les minuteurs sont protégés :
   * une exception dans le rappel annule le tour sans arrêter le serveur. ATTENTION : tous les minuteurs posés par le
   * jeu sont annulés par le moteur à chaque changement de sous-phase (intro → jeu → résultats) ; un minuteur posé en
   * intro et voulu en jeu doit être reposé dans `demarrerJeu`.
   */
  horloge: { maintenant(): number; apres(ms: number, rappel: () => void): MinuteurMiniJeu };
  /** Hasard reproductible, dérivé de `graine` (à utiliser à la place de `Math.random`). */
  alea: AleaMiniJeu;
  /**
   * Heure (ms, même repère que `horloge.maintenant()`) à laquelle le moteur mettra fin à la phase jeu, ou `null`
   * avant le début du jeu. Connue dès `demarrerJeu` : afficher ce compte à rebours, jamais « maintenant + durée ».
   */
  finJeuA(): number | null;
  /**
   * Ids des joueurs dont on peut attendre un message : humains connectés (et non partis) + bots qui ont une
   * stratégie. Les bots « passifs » (ni `strategieBot` ni `messageBot`) en sont exclus : à utiliser pour décider si
   * « tout le monde a joué ». Recalculé à chaque appel.
   */
  presents(): ReadonlySet<IdJoueur>;
  /**
   * Classement complet sans ex æquo (meilleur score d’abord). `departage` renvoie < 0 si `a` passe devant `b` ;
   * à défaut, l’ordre d’arrivée des joueurs dans `joueurs`. Un joueur absent de `scores` est classé derrière.
   */
  classer(scores: ReadonlyMap<IdJoueur, number>, departage?: (a: IdJoueur, b: IdJoueur) => number): IdJoueur[];
  /** Vue envoyée à la télé : sérialisable en JSON, ≤ 16 Ko, sinon journalisée et NON envoyée (le jeu continue). */
  tele: { afficher(vue: unknown): void };
  /** Vue d’un téléphone (mêmes règles que pour la télé). */
  telephone: (id: IdJoueur) => { afficher(vue: unknown): void };
  signaler: { introTerminee(): void; jeuTermine(): void };
}

export interface StatsMiniJeu {
  [nom: string]: number | string | boolean;
}

export interface ResultatMiniJeu {
  /** Classement COMPLET sans ex æquo : du 1er au dernier. */
  classement: IdJoueur[];
  stats?: Record<IdJoueur, StatsMiniJeu>;
  faitsMarquants?: string[];
}

export interface InstanceMiniJeu {
  demarrerIntro(): void;
  demarrerJeu(): void;
  /**
   * Message d’un téléphone. Rejeter ce qui est hors phase ou invalide : renvoyer un message d’erreur en
   * français (affiché au joueur) ou ne rien renvoyer pour ignorer silencieusement.
   */
  recevoir(joueur: IdJoueur, message: unknown): void | string;
  joueurDeconnecte(joueur: IdJoueur): void;
  joueurReconnecte(joueur: IdJoueur): void;
  /** Fin de la phase jeu (naturelle ou forcée) : rend le résultat. */
  terminer(): ResultatMiniJeu;
  demarrerResultats(): void;
  /** Libère minuteurs et ressources. Appelé quoi qu’il arrive. */
  detruire(): void;
}

export interface ModuleMiniJeu {
  declaration: DeclarationMiniJeu;
  creer(contexte: ContexteMiniJeu): InstanceMiniJeu;
  /**
   * Facultatif (mode test) : message qu’un bot envoie pendant la phase jeu. `alea` renvoie un réel dans [0, 1[.
   * Ne renvoyer que ce qu’un vrai joueur pourrait envoyer.
   */
  messageBot?(alea: () => number, joueur: JoueurMiniJeu): unknown;
  /**
   * Facultatif : stratégie d’un bot, plusieurs messages possibles. Chaque élément donne le délai en ms DEPUIS LE DÉBUT
   * de la phase jeu et le message (celui qu’un vrai joueur enverrait). Les délais au-delà de la fin du jeu sont
   * ignorés ; 50 messages au plus. Prioritaire sur `messageBot`. Un module sans `strategieBot` ni `messageBot` rend
   * ses bots « passifs » : ils ne jouent pas et ne sont pas comptés dans `ctx.presents()`.
   */
  strategieBot?(ctx: ContexteBot): Iterable<EtapeBot>;
  /** Schéma des messages des téléphones : le cœur le vérifie (avec taille et débit) AVANT `recevoir`. */
  messages?: Schema;
  /** Schémas facultatifs des vues sortantes (la sérialisation JSON et la taille sont toujours vérifiées). */
  vues?: { tele?: Schema; telephone?: Schema };
}

export interface EtapeBot {
  apresMs: number;
  message: unknown;
}

export interface ContexteBot {
  joueur: JoueurMiniJeu;
  joueurs: JoueurMiniJeu[];
  /** Hasard propre à ce bot, dérivé de la graine du tour (reproductible). */
  alea: AleaMiniJeu;
  /** Durée réelle de la phase jeu en ms. */
  dureeJeuMs: number;
  graine: number;
}
