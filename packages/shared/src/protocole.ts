// Protocole temps réel entre le serveur de jeu (Colyseus) et le web.
// Voir mvp/02-architecture.md. Toute évolution doit rester compatible et être notée dans CHANGELOG.md.

import type { Astre, Couleur, DureeMinutes, IdObjet } from "./constantes.js";

export type IdJoueur = string;
export type IdCase = string;

/** Ajout : préréglage de partie choisi par le Capitaine. « fete » (défaut) : rattrapage actif, ordre de priorité du dernier au premier. « competition » : rattrapage coupé, ordre de priorité tiré au sort. */
export type PresetPartie = "fete" | "competition";

// ---------- Entrée dans la salle ----------

export type OptionsEntree =
  | { role: "tele" }
  | { role: "joueur"; appareilId: string };

// ---------- Phases (ordre de game-design/01-boucle-de-tour.md) ----------

export type Phase =
  | "lobby"
  | "annonce" // annonce du tour : navette ouverte, Blink, classement
  | "objets_de" // fenêtre commune de 15 s : objets puis dé
  | "revelation" // objets utilisés et valeurs de dé finales
  | "route" // choix aux embranchements (6 s)
  | "deplacement" // les pions bougent ensemble
  | "blink" // confirmation d’achat du Blink (4 s)
  | "resolution" // effets des cases, récap express, scènes
  | "station" // achats à la Station
  | "transition_mini_jeu" // « Clin d’œil n° X »
  | "mini_jeu" // sous-phases : intro, jeu, résultats
  | "recompenses" // gains par rang et objet gratuit
  | "bonus_fin" // Blinks filants
  | "podium"; // classement final

export type SousPhaseMiniJeu = "intro" | "jeu" | "resultats";

// ---------- État public (diffusé à tous par le message « etat ») ----------

export interface JoueurPublic {
  id: IdJoueur;
  pseudo: string;
  astre: Astre;
  couleur: Couleur;
  estBot: boolean;
  connecte: boolean;
  /** Case occupée (identifiant du plateau), null dans le lobby. */
  position: IdCase | null;
  pieces: number;
  blinks: number;
  /** Nombre d’objets en main (leur nature reste privée). */
  nbObjets: number;
  rang: number;
  /** Effets visibles par tous (bouclier actif, ancré, piège posé, immunité au vol…). */
  effets: string[];
  /** A déjà agi pendant la phase en cours (dé lancé, route choisie…), pour l’affichage. */
  aAgi: boolean;
  tourArrivee: number;
}

export interface MiniJeuPublic {
  id: string;
  nom: string;
  regle: string;
  /** Numéro du clin d’œil dans la partie (1, 2, 3…). */
  numero: number;
  sousPhase: SousPhaseMiniJeu;
}

export interface ResultatFinal {
  classement: { joueurId: IdJoueur; rang: number; blinks: number; pieces: number }[];
  blinksFilants: {
    categorie: string;
    libelle: string;
    gagnants: IdJoueur[];
    /** Ajout : les 3 premiers de la statistique, pour la révélation. */
    top?: { joueurId: IdJoueur; valeur: number }[];
  }[];
  /** Vrai si un tirage a départagé une égalité au sommet. */
  tirage: boolean;
}

export interface EtatPublic {
  version: number;
  code: string;
  phase: Phase;
  sousPhase: SousPhaseMiniJeu | null;
  /** Horloge du serveur en millisecondes, pour calculer le décalage côté web. */
  maintenantServeur: number;
  /** Fin de la phase minutée en cours, ou null. */
  phaseFinA: number | null;
  reglages: {
    dureeMinutes: DureeMinutes;
    toursTotal: number;
    modeTest: boolean;
    /** Ajout : préréglage en vigueur (absent = « fete » pour un serveur plus ancien). */
    preset?: PresetPartie;
  };
  /** Heure de fin estimée (ms), affichée dans le lobby et pendant la partie. */
  heureFinEstimee: number | null;
  tour: number;
  capitaineId: IdJoueur | null;
  joueurs: JoueurPublic[];
  /** Identifiants des joueurs du 1er au dernier (Blinks, puis pièces). */
  classement: IdJoueur[];
  plateau: {
    id: string;
    navetteOuverte: number;
    caseBlink: IdCase;
    prixBlink: number;
  };
  /** Catégories de Blinks filants annoncées au lobby. */
  categoriesBlinksFilants: { id: string; libelle: string }[];
  miniJeu: MiniJeuPublic | null;
  fin: ResultatFinal | null;
  /** Ajout : pièges posés sur le plateau (Peau de banane), visibles de tous. */
  pieges?: PiegePublic[];
  /** Ajout : offre commune de la Station pendant le tour (null hors du tour de la Station). */
  station?: StationPublic | null;
}

export interface PiegePublic {
  caseId: IdCase;
  poseurId: IdJoueur;
  /** Dernier tour pendant lequel le piège est actif. */
  jusquAuTour: number;
}

export interface StationPublic {
  offres: { objet: IdObjet; prix: number; stock: number }[];
  /** Joueurs arrêtés à la Station ce tour-ci. */
  presents: IdJoueur[];
  /** Fin de la fenêtre d’achat (ms serveur), ou null si fermée. */
  fenetreFinA: number | null;
}

// ---------- État privé (message « prive », envoyé au seul joueur concerné) ----------

export type ActionAttendue =
  | { type: "profil" }
  | { type: "attente" }
  | { type: "objets_de"; objetsUtilisables: IdObjet[]; deJaLance: boolean }
  | {
      type: "route";
      /**
       * `direction` identifie la route par sa case d’arrivée (une route = une suite de cases de la longueur du dé).
       * `chemin` (ajout) donne les cases parcourues, pour la mini-carte.
       */
      choix: { direction: IdCase; libelle: string; chemin?: IdCase[] }[];
      parDefaut: IdCase;
    }
  | { type: "blink"; prix: number; peutPayer: boolean }
  | { type: "station"; offres: OffreStation[]; achatsRestants: number }
  | { type: "cible"; objet: IdObjet; ciblesPossibles: IdJoueur[] }
  /** Ajout : le gagnant du mini-jeu choisit un objet gratuit parmi les propositions (8 s). */
  | {
      type: "objet_gratuit";
      propositions: IdObjet[];
      /** Ajout : vrai si l’inventaire est plein. Il faut alors jeter un objet (`jeter` dans `choisir_objet_gratuit`, ou `jeter_objet` avant) ou refuser. */
      inventairePlein?: boolean;
    }
  | { type: "mini_jeu" };

export interface OffreStation {
  objet: IdObjet;
  prix: number;
  /** Prix avant remise de rattrapage, si une remise s’applique. */
  prixInitial?: number;
  achetable: boolean;
  raison?: string;
}

export interface EtatPrive {
  joueurId: IdJoueur;
  estCapitaine: boolean;
  inventaire: IdObjet[];
  /** Valeur de dé tirée (privée tant que la révélation n’a pas eu lieu). */
  deTire: number | null;
  actionAttendue: ActionAttendue | null;
  /** Profil pré-rempli depuis la base si l’appareil est connu. */
  profilPropose: { pseudo: string; astre: Astre; couleur: Couleur } | null;
  /** Astres et couleurs déjà pris par d’autres, pour griser les choix. */
  astresPris: Astre[];
  couleursPrises: Couleur[];
}

// ---------- Actions des joueurs (message « action ») ----------

export type ActionJoueur =
  | { type: "lancer_de" }
  | { type: "utiliser_objet"; objet: IdObjet; cible?: IdJoueur; valeur?: number }
  | { type: "choisir_route"; direction: IdCase }
  | { type: "acheter_blink"; accepte: boolean }
  | { type: "station_acheter"; objet: IdObjet }
  | { type: "station_fermer" }
  /** Ajout : « Prêt » dans la phase objets et dé (ferme la phase plus tôt si tous sont prêts). */
  | { type: "pret" }
  /** Ajout : choix de l’objet gratuit du gagnant d’un mini-jeu. */
  | { type: "choisir_objet_gratuit"; objet: IdObjet; /** Ajout : objet de l’inventaire à jeter pour faire de la place (inventaire plein). */ jeter?: IdObjet }
  /** Ajout : jeter un objet de son inventaire (Station ouverte pour le joueur, ou objet gratuit en attente). */
  | { type: "jeter_objet"; objet: IdObjet }
  /** Ajout : refuser l’objet gratuit (inventaire plein) et recevoir la consolation en pièces. */
  | { type: "refuser_objet_gratuit" };

// ---------- Événements à animer sur la Télé (message « evenements ») ----------

/**
 * Chaque événement a un identifiant unique et un type. La liste est extensible :
 * le web doit ignorer sans erreur un type qu’il ne connaît pas.
 */
export type Evenement = { id: string; tour: number } & (
  | { type: "objet_utilise"; joueurId: IdJoueur; objet: IdObjet; cible?: IdJoueur; effet: string }
  | { type: "de"; joueurId: IdJoueur; valeurs: number[]; total: number }
  | { type: "deplacement"; joueurId: IdJoueur; chemin: IdCase[] }
  | { type: "pieces"; joueurId: IdJoueur; delta: number; raison: string }
  | { type: "blink_achete"; joueurId: IdJoueur; prix: number }
  | { type: "blink_vole"; voleurId: IdJoueur; victimeId: IdJoueur }
  | { type: "blink_deplace"; de: IdCase; vers: IdCase }
  | { type: "objet_gagne"; joueurId: IdJoueur; source: "station" | "cadeau" | "mini_jeu" | "chaos" }
  | { type: "chaos"; joueurId: IdJoueur; evenementChaos: string; libelle: string; description: string }
  | { type: "rattrapage"; joueurId: IdJoueur; description: string }
  | { type: "scene"; nom: string; dureeMs: number; donnees?: Record<string, unknown> }
  | { type: "message"; texte: string }
);

// ---------- Messages ----------

/** Messages envoyés par le serveur. */
export interface MessagesServeur {
  etat: EtatPublic;
  prive: EtatPrive;
  evenements: Evenement[];
  "miniJeu:vue": { miniJeuId: string; vue: unknown };
  erreur: { code: string; message: string };
}

/** Messages envoyés par les clients. */
export interface MessagesClient {
  profil: { pseudo: string; astre: Astre; couleur: Couleur };
  /** `dureeMinutes` devient facultatif, `preset` est ajouté (facultatif) : au moins un des deux. Capitaine, lobby seulement. */
  reglages: { dureeMinutes?: DureeMinutes; preset?: PresetPartie };
  "bot:ajouter": Record<string, never>;
  "bot:retirer": Record<string, never>;
  lancer: Record<string, never>;
  rejouer: Record<string, never>;
  /** Ajout : le Capitaine revient au lobby depuis le podium (mêmes joueurs et bots, réglages conservés). */
  retour_lobby: Record<string, never>;
  action: ActionJoueur;
  miniJeu: { message: unknown };
}

export type TypeMessageServeur = keyof MessagesServeur;
export type TypeMessageClient = keyof MessagesClient;
