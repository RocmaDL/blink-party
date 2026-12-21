// Protocole temps réel entre le serveur de jeu (Colyseus) et le web.
// Voir mvp/02-architecture.md. Toute évolution doit être notée dans CHANGELOG.md (la branche refonte/plateau-godot rompt la compatibilité : tour par tour).

import type { Astre, Couleur, DureeMinutes, IdObjet } from "./constantes.js";

export type IdJoueur = string;
export type IdCase = string;

/** Fermeture envoyée au téléphone quand le Capitaine le retire du lobby. */
export const CODE_FERMETURE_JOUEUR_RETIRE = 4002;

/** Fermeture envoyée au téléphone quand le joueur quitte lui-même la partie (message `quitter`) : pas de reconnexion automatique. */
export const CODE_FERMETURE_JOUEUR_PARTI = 4003;

/** Fermeture envoyée à l’ancienne connexion quand le même appareil rejoint depuis un autre onglet : définitive, pas de reconnexion. */
export const CODE_FERMETURE_AUTRE_ONGLET = 4001;

/**
 * Code d’erreur (ServerError) quand une télé rejoint sans jeton valide (`OptionsEntree.jetonTele`). La télé créatrice
 * reçoit son jeton par le message `tele:jeton` juste après son entrée.
 */
export const CODE_REFUS_JETON_TELE = 403;

/** Ajout : préréglage de partie choisi par le Capitaine. « fete » (défaut) : rattrapage actif, ordre de priorité du dernier au premier. « competition » : rattrapage coupé, ordre de priorité tiré au sort. */
export type PresetPartie = "fete" | "competition";

// ---------- Entrée dans la salle ----------

export type OptionsEntree =
  /**
   * `jetonTele` : jeton reçu par `tele:jeton` à la création de la partie ; obligatoire pour revenir dans une partie
   * existante (`joinById`). Absent à la création (`create`).
   */
  | { role: "tele"; jetonTele?: string }
  | { role: "joueur"; appareilId: string };

// ---------- Phases (tour par tour, spec de la refonte Godot, section 7) ----------

export type Phase =
  | "lobby"
  | "introduction" // Ajout : règles, « Tous prêts ? », visite guidée du plateau (passable par le Capitaine)
  | "ordre_passage" // début de partie : chaque joueur frappe un dé, l’ordre est fixé pour toute la partie
  | "annonce_tour" // « Tour 3 / 8 » : survol du plateau, navette ouverte, Blink (8 s)
  | "tour_joueur" // le tour d’un seul joueur (`joueurActifId`), découpé en étapes (`etape`)
  | "transition_mini_jeu" // « Clin d’œil n° X »
  | "mini_jeu" // sous-phases : intro, jeu, résultats
  | "recompenses" // gains par rang et objet gratuit
  | "bonus_fin" // Blinks filants
  | "podium"; // classement final

/** Étapes du tour d’un joueur (phase `tour_joueur`). */
export type EtapeTourJoueur =
  | "annonce" // « Au tour de Léa » (1,5 s)
  | "choix" // objets facultatifs puis dé (20 s au plus, dé automatique ensuite)
  | "de" // le dé tourne puis s’arrête (1,5 s)
  | "deplacement" // le pion saute case par case (0,45 s par case)
  | "route" // embranchement : choix de la prochaine case (8 s)
  | "blink" // passage sur le Blink : acheter ou passer (8 s)
  | "station" // arrêt sur la Station : achats (8 s)
  | "case" // effet de la case d’arrivée (1,5 s, scènes 8 s au plus)
  | "fin"; // la carte du joueur se met à jour (0,5 s)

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
    /** Ajout : phrase de règle de la catégorie (`ModuleBonus.statistique`). */
    statistique?: string;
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
    /** Ajout : son de la télé (défaut `true`), commandé par le Capitaine ; la télé applique le muet. */
    sonTele?: boolean;
    /** Ajout : introduction de début de partie (défaut `true`), réglée par le Capitaine dans le lobby. */
    introduction?: boolean;
  };
  /** Ajout : étape de l’introduction (phase `introduction`), null hors phase. */
  introduction?: { etape: "regles" | "prets" | "visite"; prets: IdJoueur[] } | null;
  /** Ajout : notion en cours d’affichage (« une notion, un moment »), remise à null à l’étape suivante. */
  notion?: { notion: string; texte: string; premiere: boolean } | null;
  /** Heure de fin estimée (ms), affichée dans le lobby et pendant la partie. */
  heureFinEstimee: number | null;
  tour: number;
  /** Ajout (tour par tour) : ordre de passage, fixé au début de la partie et inchangé ensuite ([] avant). */
  ordre: IdJoueur[];
  /** Ajout : joueur dont c’est le tour (phase `tour_joueur`), sinon null. */
  joueurActifId: IdJoueur | null;
  /** Ajout : étape du tour du joueur actif, sinon null. */
  etape: EtapeTourJoueur | null;
  /** Ajout : cases qu’il reste à parcourir pendant le déplacement du joueur actif, sinon null. */
  pasRestants: number | null;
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
  categoriesBlinksFilants: { id: string; libelle: string; /** Ajout : phrase de règle. */ statistique?: string }[];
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
  /** Ajout (tour par tour) : début de partie, le joueur frappe son dé d’ordre de passage (`lancer_de`). */
  | { type: "de_ordre" }
  /** Ajout : c’est mon tour (étapes choix et dé) ; objets utilisables avant de lancer le dé. */
  | { type: "mon_tour"; objetsUtilisables: IdObjet[]; deJaLance: boolean }
  | {
      type: "route";
      /**
       * Embranchement : `direction` est la PROCHAINE CASE choisie (plus la case d’arrivée de tout le déplacement).
       * `chemin` donne la suite de cases la plus probable à partir de ce choix, pour la mini-carte.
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
  /** Ajout : position du joueur dans chaque catégorie de Blinks filants (rappel du téléphone). */
  blinksFilants?: { id: string; libelle: string; rang: number; sur: number }[];
  actionAttendue: ActionAttendue | null;
  /** Profil pré-rempli depuis la base si l’appareil est connu. */
  profilPropose: { pseudo: string; astre: Astre; couleur: Couleur } | null;
  /** Astres et couleurs déjà pris par d’autres, pour griser les choix. */
  astresPris: Astre[];
  couleursPrises: Couleur[];
}

// ---------- Actions des joueurs (message « action ») ----------

export type ActionJoueur =
  /** Pendant `ordre_passage` : dé d’ordre. Pendant l’étape `choix` du joueur actif : le dé du tour. */
  | { type: "lancer_de" }
  | { type: "utiliser_objet"; objet: IdObjet; cible?: IdJoueur; valeur?: number }
  | { type: "choisir_route"; direction: IdCase }
  | { type: "acheter_blink"; accepte: boolean }
  | { type: "station_acheter"; objet: IdObjet }
  | { type: "station_fermer" }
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
  /** Déplacement forcé (Téléportation, Recul, échange de places) : le pion rejoint la dernière case de `chemin`. */
  | { type: "deplacement"; joueurId: IdJoueur; chemin: IdCase[] }
  /** Ajout (tour par tour) : fin du dé d’ordre de passage. `ordre` est vide tant qu’une égalité reste à relancer. */
  | { type: "ordre_passage"; valeurs: Record<IdJoueur, number>; ordre: IdJoueur[] }
  /** Ajout : début du tour d’un joueur (« Au tour de Léa »). */
  | { type: "tour_joueur"; joueurId: IdJoueur }
  /** Ajout : un saut du pion d’une case à la suivante, `restants` cases à parcourir après ce saut. */
  | { type: "pas"; joueurId: IdJoueur; de: IdCase; vers: IdCase; restants: number }
  | { type: "pieces"; joueurId: IdJoueur; delta: number; raison: string }
  | { type: "blink_achete"; joueurId: IdJoueur; prix: number }
  | { type: "blink_vole"; voleurId: IdJoueur; victimeId: IdJoueur }
  | { type: "blink_deplace"; de: IdCase; vers: IdCase }
  | { type: "objet_gagne"; joueurId: IdJoueur; source: "station" | "cadeau" | "mini_jeu" | "chaos" }
  | { type: "chaos"; joueurId: IdJoueur; evenementChaos: string; libelle: string; description: string }
  | { type: "rattrapage"; joueurId: IdJoueur; description: string }
  | { type: "scene"; nom: string; dureeMs: number; donnees?: Record<string, unknown> }
  | { type: "message"; texte: string }
  /** Ajout : notion présentée en légende (`premiere` : texte complet ; sinon demi-phrase de rappel). */
  | { type: "notion"; notion: string; texte: string; premiere: boolean; dureeMs: number }
);

// ---------- Messages ----------

/** Messages envoyés par le serveur. */
export interface MessagesServeur {
  etat: EtatPublic;
  prive: EtatPrive;
  evenements: Evenement[];
  "miniJeu:vue": { miniJeuId: string; vue: unknown };
  erreur: { code: string; message: string };
  /**
   * Ajout : jeton secret de la télé, envoyé à la télé seulement (à son entrée, et à chaque retour accepté). À garder
   * (sessionStorage) et à présenter dans `OptionsEntree.jetonTele` pour revenir dans la partie.
   */
  "tele:jeton": { jeton: string };
}

/** Messages envoyés par les clients. */
export interface MessagesClient {
  profil: { pseudo: string; astre: Astre; couleur: Couleur };
  /** `dureeMinutes` devient facultatif, `preset` est ajouté (facultatif) : au moins un des deux. Capitaine, lobby seulement. */
  reglages: { dureeMinutes?: DureeMinutes; preset?: PresetPartie; sonTele?: boolean; introduction?: boolean };
  "bot:ajouter": Record<string, never>;
  "bot:retirer": Record<string, never>;
  "joueur:retirer": { joueurId: IdJoueur };
  /** Ajout : le joueur quitte la partie (retiré dans le lobby, remplacé par un bot en partie). */
  quitter: Record<string, never>;
  lancer: Record<string, never>;
  /** Ajout : « Je suis prêt » pendant l’introduction. */
  "intro:pret": Record<string, never>;
  /** Ajout : le Capitaine passe l’introduction. */
  "intro:passer": Record<string, never>;
  rejouer: Record<string, never>;
  /** Ajout : le Capitaine revient au lobby depuis le podium (mêmes joueurs et bots, réglages conservés). */
  retour_lobby: Record<string, never>;
  action: ActionJoueur;
  miniJeu: { message: unknown };
  /** Ajout : la télé (rôle `tele` seulement) a fini de jouer ces événements ; le serveur passe à l’étape suivante. */
  "tele:fini": { ids: string[] };
}

export type TypeMessageServeur = keyof MessagesServeur;
export type TypeMessageClient = keyof MessagesClient;
