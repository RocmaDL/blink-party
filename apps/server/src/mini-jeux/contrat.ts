// Contrat de mini-jeu : game-design/08-contrat-mini-jeu.md (sections 5 et 6), repris tel quel.
// Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte. Il ne touche jamais aux pièces, Blinks, objets ni au plateau.

import type { Souvenir } from "@blink/shared";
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
  /**
   * Nombre de manches du jeu (absent : 1). C’est lui qui fixe la longueur : peu de manches, chacune prend son temps (Rocma,
   * 28/12/2026). `./manches.ts` : `derniereManche(ctx, numero)`.
   */
  manches?: number;
  /**
   * Garde-fou : fin de la phase jeu imposée par le moteur, si personne ne répond jamais. `dureeJeuManches` (manches.ts) la
   * calcule. De 30 à 900 s ; le jeu finit de lui-même bien avant.
   */
  dureeJeuSecondes: number;
  /** Au moins 30 s de plus que `dureeJeuSecondes` (intro et résultats), ≤ 930 s. */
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
  /** `true` : un bot tient ce téléphone au lancement. De quoi lui proposer un contenu qu’il sait jouer ; jamais pour le noter autrement. */
  bot?: boolean;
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
  /** Entier de 32 bits, le même à tous les tours d’une partie : de quoi ne pas ressortir un contenu déjà vu dans la soirée. */
  graineSoiree?: number;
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
  /** Nombre de manches à jouer : `declaration.manches`, ou 1 pendant l’entraînement. */
  manches: number;
  /**
   * Entraînement : une manche pour de faux, avant le vrai jeu, la première fois. Rien n’y compte. La faire courte et facile (30 à
   * 60 s), puis `signaler.jeuTermine()`. Le moteur jette le résultat et recrée une instance pour le vrai jeu.
   */
  entrainement: boolean;
  /**
   * Ids des joueurs dont on peut attendre un message : humains connectés (et non partis) et bots. Un bot en panne (son
   * code a levé une exception) en sort. À utiliser pour décider si « tout le monde a joué ». Recalculé à chaque appel.
   */
  presents(): ReadonlySet<IdJoueur>;
  /**
   * Classement complet sans ex æquo (meilleur score d’abord). `departage` renvoie < 0 si `a` passe devant `b` ;
   * à défaut (ou à 0), un tirage au sort dérivé de la graine du tour. Un joueur absent de `scores` est classé derrière.
   */
  classer(scores: ReadonlyMap<IdJoueur, number>, departage?: (a: IdJoueur, b: IdJoueur) => number): IdJoueur[];
  /** Vue envoyée à la télé : sérialisable en JSON, ≤ 16 Ko, sinon journalisée et NON envoyée (le jeu continue). */
  tele: { afficher(vue: unknown): void };
  /** Vue d’un téléphone (mêmes règles que pour la télé). */
  telephone: (id: IdJoueur) => { afficher(vue: unknown): void };
  /**
   * `jeuTermine` : le jeu est fini, place aux résultats (ou, à l’entraînement, au vrai jeu).
   */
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
  /** Dessins et mèmes à garder pour l’album de fin de partie (@blink/shared, souvenirs.ts). 64 Ko au plus chacun. */
  souvenirs?: Souvenir[];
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
  /**
   * La bonne réponse de la question en cours, ou `undefined` s’il n’y en a pas (jeu d’adresse, vote…). Elle sert à deux
   * choses : au bot, pour SIMULER un joueur qui trouve parfois ; aux essais, pour jouer le joueur parfait. Elle ne
   * dépend jamais de ce que les joueurs ont envoyé, et ne part dans aucune vue avant la révélation.
   */
  bonneReponse?(): unknown;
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
   * OBLIGATOIRE. Comment un bot joue à ce mini-jeu : c’est l’auteur du jeu qui l’écrit, le serveur ne devine rien.
   * Un module sans `bot` est refusé à l’enregistrement (`verifierModule`).
   */
  bot: BotMiniJeu;
  /**
   * OBLIGATOIRE. Forme exacte du message d’un téléphone (texte, nombre, position…), donc aussi de celui d’un bot : le
   * cœur la vérifie (avec taille et débit) AVANT `recevoir`.
   */
  messages: Schema;
  /** Schémas facultatifs des vues sortantes (la sérialisation JSON et la taille sont toujours vérifiées). */
  vues?: { tele?: Schema; telephone?: Schema };
}

/**
 * Le bot d’un mini-jeu. Il joue comme un téléphone : le cœur lui montre la dernière vue de SON téléphone, il répond par
 * les messages qu’un joueur enverrait. Il ne garde aucun état : tout ce qu’il sait est dans `ContexteBot`.
 *
 * Le même bot sert dans la partie, dans « jouer seul », dans les essais et dans le simulateur (outils/simulateur).
 */
export interface BotMiniJeu<Vue = unknown, Message = unknown, Reponse = unknown> {
  /**
   * Repère de la question que pose cette vue (« manche-2 »), ou `null` s’il n’y a rien à faire (intro, attente,
   * révélation, déjà répondu). Le cœur appelle `repondre` une seule fois par repère, et annule les messages pas encore
   * partis dès que le repère change.
   */
  question(vue: Vue): string | null;
  /** Les messages à envoyer pour cette question (50 au plus). Aucun message : le joueur qui sèche. */
  repondre(ctx: ContexteBot<Vue, Reponse>): Iterable<EtapeBot<Message>>;
}

export interface EtapeBot<Message = unknown> {
  /** Délai en ms depuis l’apparition de la question sur le téléphone du bot. Au-delà de la fin du jeu : ignoré. */
  apresMs: number;
  /** Exactement ce qu’enverrait un téléphone. */
  message: Message;
}

export interface ContexteBot<Vue = unknown, Reponse = unknown> {
  /** Dernière vue du téléphone de ce bot : ce que verrait un joueur à sa place, rien de plus. */
  vue: Vue;
  /**
   * Ce que rend `bonneReponse()` de l’instance, ou `undefined` : le jeu n’en a pas, ou le bot joue à travers le réseau
   * (simulateur) et ne peut pas la connaître. Sert à simuler un taux de réussite humain, jamais à répondre juste à
   * chaque fois : la conformité le mesure (docs/mini-jeux/normes.md, critère `bots-credibles`).
   */
  reponse: Reponse | undefined;
  /** Force de ce bot, de 0 à 1, tirée une fois pour tout le mini-jeu : un bon joueur le reste d’une manche à l’autre. */
  niveau: number;
  joueur: JoueurMiniJeu;
  joueurs: JoueurMiniJeu[];
  /** Hasard propre à ce bot, reproductible. La graine du tour n’est pas donnée : elle permettrait de tout deviner. */
  alea: AleaMiniJeu;
  /** Heure du jeu quand la question apparaît (même repère que les `finA` des vues). */
  maintenant: number;
  /** Fin de la phase jeu imposée par le moteur. */
  finJeuA: number;
}
