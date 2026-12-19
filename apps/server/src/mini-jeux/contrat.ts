// Contrat de mini-jeu : game-design/08-contrat-mini-jeu.md (sections 5 et 6), repris tel quel.
// Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte. Il ne touche jamais aux pièces, Blinks, objets ni au plateau.

export type IdJoueur = string;
export type Traductions = { fr: string; en?: string };

export type Besoin = "audioTele" | "saisieTexte" | "camera" | "micro" | "capteurs";

export interface DeclarationMiniJeu {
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

export interface ContexteMiniJeu {
  /** Joueurs présents au lancement. */
  joueurs: JoueurMiniJeu[];
  /** Classement général, du 1er au dernier (information : jamais pour modifier le résultat). */
  classementActuel: IdJoueur[];
  nombreJoueurs: number;
  /** Entier de 32 bits : tout hasard du mini-jeu en dérive. */
  graine: number;
  reglages: { sonTele: boolean; difficulte?: "facile" | "normal" };
  langue: "fr" | "en";
  numeroTour: number;
  toursTotal: number;
  /** Déjà joué dans cette partie : règle en une phrase au lieu de la démonstration. */
  dejaJoue: boolean;
  horloge: { maintenant(): number; apres(ms: number, rappel: () => void): void };
  tele: { afficher(vue: unknown): void };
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
  /**
   * Facultatif : les gagnants se partagent à parts égales la cagnotte du mini-jeu (somme du barème par rang) ;
   * les autres participants ne touchent rien. Absent : barème par rang habituel.
   */
  partage?: IdJoueur[];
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
   * `vue` est la dernière vue téléphone du bot ; le gestionnaire rappelle `messageBot` à chaque nouvelle vue.
   * Renvoyer `undefined` = ne rien envoyer. Ne renvoyer que ce qu’un vrai joueur pourrait envoyer.
   */
  messageBot?(alea: () => number, joueur: JoueurMiniJeu, vue: unknown): unknown;
}
