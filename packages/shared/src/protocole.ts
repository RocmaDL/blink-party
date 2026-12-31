// Protocole temps réel entre le serveur de jeu (Colyseus) et le web.
// Voir mvp/02-architecture.md. Toute évolution doit être notée dans CHANGELOG.md (la branche refonte/plateau-godot rompt la compatibilité : tour par tour).

import type { Astre, Couleur, DureeMinutes, IdObjet } from "./constantes.js";
import type { IdNouveaute } from "./evolution.js";
import type { ChoixPari, PariPrive, ParisAvancePrive, SelectionPari } from "./paris.js";
import type { CoteTournesol } from "./plateau.js";
import type { ChoixPlateau } from "./plateaux.js";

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
  | "introduction" // film `intro` (passable par tous d’accord, ou par le Capitaine)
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
  | "annonce" // « Au tour de Léa » (`annonce_joueur` de rythme.json, comme les autres durées)
  | "choix" // objets facultatifs puis dé, sans délai
  | "de" // le dé tourne puis s’arrête (`de`)
  | "deplacement" // le pion saute case par case (`saut_case` par case, `vol_navette` en navette)
  | "route" // embranchement : choix de la prochaine case, sans délai
  | "blink" // sur le Blink avec de quoi le payer : `blinkPropose` attend « acheter » ou « laisser », puis la cérémonie s’il achète
  | "halte" // devant une Station ou une attraction : entrer, ou passer sans animation (`EtatPublic.halte`)
  | "station" // Station, à l’arrêt ou en passant (`pasRestants` > 0) : achats, sans délai
  | "attraction" // Serre, Lunette, Pie ou Cueillette, à l’arrêt ou en passant : choix, sans délai
  | "case" // effet de la case d’arrivée (`effet_case`, scènes `scene_max` au plus)
  | "duel" // le pion a fini son lancer sur une case occupée : deux dés, sans délai
  | "fin"; // la carte du joueur se met à jour (`fin_joueur`)

/** `intro` : film (ou rappel) ; `entrainement` : une manche pour de faux, la première fois seulement. */
export type SousPhaseMiniJeu = "intro" | "entrainement" | "jeu" | "resultats";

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
  /**
   * Ajout : prix du prochain Blink pour CE joueur ; il monte à chaque Blink possédé (30, 60, 90…). Absent : serveur plus
   * ancien, le prix est `plateau.prixBlink` pour tous.
   */
  prixBlink?: number;
  /** Nombre d’objets en main (leur nature reste privée). */
  nbObjets: number;
  rang: number;
  /** Effets visibles par tous (bouclier actif, ancré, piège posé, immunité au vol…). */
  effets: string[];
  /** A déjà agi pendant la phase en cours (dé lancé, route choisie…), pour l’affichage. */
  aAgi: boolean;
  tourArrivee: number;
  /** Ajout : son prochain dé, quand il sort de l’ordinaire. Absent : un seul dé, vers l’avant (l’Ancre se lit dans `effets`). */
  prochainDe?: ProchainDe;
}

/** Ce que ses objets de ce tour et l’événement du plateau changent au dé d’un joueur. */
export interface ProchainDe {
  /** Dés encore à tirer : 0 (Dé choisi, « Un dé pour tous ») à 3 (Dé double et « Vent dans le dos »). */
  des: number;
  /** Ce qui est déjà connu, à ajouter aux dés tirés. */
  connu: number;
  /** Demi-tour : ce déplacement se fait à reculons. */
  arriere?: true;
}

export interface MiniJeuPublic {
  id: string;
  nom: string;
  regle: string;
  /** Numéro du clin d’œil dans la partie (1, 2, 3…). */
  numero: number;
  sousPhase: SousPhaseMiniJeu;
  /** Pendant `entrainement` : ceux qui veulent passer, et combien de voix il faut. `cle` : à renvoyer dans `passer`. */
  entrainement?: VoteDePassage;
}

/** Un écran que l’on passe quand tous les humains connectés sont d’accord (film, entraînement). */
export interface VoteDePassage {
  /** `presentation:<id>` ou `entrainement:<numero du mini-jeu>` : le message `passer` la renvoie telle quelle. */
  cle: string;
  passes: IdJoueur[];
  attendus: number;
}

/** Film joué par la télé (`presentations.json`), pendant que les téléphones proposent de le passer. */
export interface PresentationPublique extends VoteDePassage {
  id: string;
  titre: string;
  /** Une ou deux phrases, pour le téléphone et pour une télé sans le fichier. */
  resume: string;
  /** Fin de secours (ms serveur) si la télé ne dit rien. */
  finA: number;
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

/** Ajout : pause. Rien n’avance tant qu’elle dure ; les échéances (`phaseFinA`…) restent figées. */
export interface PausePublique {
  /** Pourquoi, en une phrase pour la table, ou null. */
  message: string | null;
  /** Ajout : posée par le Capitaine, qui la lève depuis son téléphone. Absent : l’outil de secours, lui seul la lève. */
  par?: "capitaine";
}

export interface EtatPublic {
  version: number;
  code: string;
  phase: Phase;
  sousPhase: SousPhaseMiniJeu | null;
  /** Horloge du serveur en millisecondes, pour calculer le décalage côté web. */
  maintenantServeur: number;
  /** Fin de la phase minutée en cours, ou null. Toujours null quand on attend la décision d’un joueur sur le plateau. */
  phaseFinA: number | null;
  /** Décision attendue sur le plateau : de qui, et depuis quand (ms serveur). Au bout de 30 s, `capitaine:passer` est accepté. */
  attente?: { joueurs: IdJoueur[]; depuis: number } | null;
  /** Film en cours, ou null. */
  presentation?: PresentationPublique | null;
  /** Halte proposée (étape `halte`) : la télé le dit d’une ligne, sans bouger la caméra. */
  halte?: { joueurId: IdJoueur; lieu: LieuHalte; nom: string; caseId: IdCase } | null;
  /** Blink proposé (étape `blink`, avant la réponse). */
  blinkPropose?: { joueurId: IdJoueur; prix: number } | null;
  /**
   * Ajout : la roue des mini-jeux de la télé, pendant `transition_mini_jeu` seulement (absent ailleurs). Le serveur a déjà
   * tiré : la roue montre `choix` (les mini-jeux jouables avec cette table, dans l’ordre du registre) et ne fait que
   * s’arrêter sur `tireId`. `arretA` : heure du jeu (ms) où elle doit être posée ; null quand elle n’a pas à tourner
   * (aucune télé à l’entrée de la phase, ou un seul mini-jeu possible). Rien d’autre du mini-jeu n’est publié avant `mini_jeu`.
   */
  roueMiniJeu?: { choix: { id: string; nom: string }[]; tireId: string; arretA: number | null };
  /** Au podium : dessins et mèmes gardés, à revoir sur `/souvenirs/<jeton>`. */
  souvenirs?: { jeton: string; nombre: number } | null;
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
    /**
     * Ajout : plateau choisi par le Capitaine au lobby. « hasard » : `plateau.id` donne celui qui a été tiré. Absent : partie
     * commencée avant ce choix, sur son plateau d’origine.
     */
    plateau?: ChoixPlateau;
  };
  /** Étape de l’introduction, null hors phase. Depuis le 28/12/2026 : toujours `regles`, pendant le film `intro`. */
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
    /** 0 : ce plateau n’a pas de navettes. */
    navetteOuverte: number;
    /**
     * Ajout : toutes les navettes ouvertes en ce moment, `navetteOuverte` en premier (les trois pendant le tour d’un
     * joueur qui a joué la Clé de navette). Absent : serveur plus ancien, seule `navetteOuverte` est ouverte.
     */
    navettesOuvertes?: number[];
    caseBlink: IdCase;
    /** Prix du prochain Blink. `joueurs[].prixBlink` donne celui de chacun (le même pour tous, sauf promotion). */
    prixBlink: number;
    /** Nouveautés déjà ouvertes (evolution.ts). Absent : serveur plus ancien, tout est ouvert. Le type à montrer : `typeVisible`. */
    nouveautes?: IdNouveaute[];
    /** Ajout : route ouverte à la sortie de la Clairière, et prix pour tourner le Grand Tournesol vers l’autre. */
    tournesol?: { cote: CoteTournesol; prix: number };
    /** Ajout : pièces dans la Citerne (case C0). S’arrêter pile dessus les gagne toutes. */
    citerne?: number;
    /** Ajout : Pousses plantées par les joueurs. Passer dessus verse son péage au propriétaire (`PoussePublique.peage`). */
    pousses?: PoussePublique[];
    /** Ajout : ce que coûterait une Pousse plantée maintenant (doublé au Crépuscule). Celles qui ont grandi coûtent plus. */
    peage?: number;
    /** Ajout : vrai pendant les derniers tours (bleues, rouges, péages et duels comptent double). */
    crepuscule?: boolean;
  };
  /** Ajout : halte en cours à une attraction (étape `attraction`), visible de tous comme la Station ; null sinon. */
  attraction?: AttractionPublique | null;
  /** Ajout : duel de dés en cours (étape `duel`), null sinon. */
  duel?: DuelPublic | null;
  /** Catégories de Blinks filants annoncées au lobby. */
  categoriesBlinksFilants: { id: string; libelle: string; /** Ajout : phrase de règle. */ statistique?: string }[];
  miniJeu: MiniJeuPublic | null;
  /** Ajout : numéro du mini-jeu annoncé par la transition « Clin d’œil n° X », avant qu’il soit tiré ; null sinon. */
  numeroClin?: number | null;
  fin: ResultatFinal | null;
  /** Ajout : pièges posés sur le plateau (Peau de banane), visibles de tous. */
  pieges?: PiegePublic[];
  /** Ajout : offre commune de la Station pendant le tour (null hors du tour de la Station). */
  station?: StationPublic | null;
  /** Ajout : événement du plateau en cours ou annoncé, tant qu’il compte ; null sinon. Absent : serveur plus ancien. */
  evenement?: EvenementPublic | null;
  /** Ajout : pendant les récompenses, le gagnant qui choisit encore son objet sur son téléphone. Absent : personne. */
  objetAChoisir?: IdJoueur;
  /** Ajout : partie en pause (Capitaine ou outil de secours), ou null. */
  pause?: PausePublique | null;
  /**
   * Ajout : phrases de l’outil de secours à montrer à la télé, par-dessus tout écran (« Correction : Lou récupère
   * 10 pièces. »), la plus récente à la fin. Le serveur les retire au bout de quelques secondes, jamais pendant la pause.
   */
  annoncesSecours?: string[];
}

/** Âge d’une Pousse : semis, pousse, citrouille. */
export type StadePousse = 1 | 2 | 3;

export interface PoussePublique {
  caseId: IdCase;
  joueurId: IdJoueur;
  /** Ajout : son stade. Toujours 2 là où les Pousses ne grandissent pas. */
  stade: StadePousse;
  /** Ajout : ce qu’elle coûte à qui passe dessus en ce moment, Crépuscule compris. */
  peage: number;
}

/** Ajout : attractions de quartier. Une case, une chose à y faire, en passant ou en s’arrêtant. */
export type IdAttraction = "serre" | "lunette" | "pie" | "cueillette";

/**
 * Ajout : une réponse possible à une attraction. Identifiants : `passer` (toujours permis) ; Serre `graine` ; Lunette
 * `quartier:<QuartierPlateau>` ; Pie `pieces:<IdJoueur>` et `blink:<IdJoueur>` ; Cueillette `cueillir` et `garder`.
 */
export interface OptionAttraction {
  id: string;
  libelle: string;
  detail?: string;
  /** Prix en pièces (absent : gratuit). */
  prix?: number;
  /** Victime visée (Pie). */
  joueurId?: IdJoueur;
  /** Quartier visé (Lunette). */
  quartier?: QuartierPlateau;
  /** Faux : à griser, avec `raison` (« Protégé », « Il te manque 4 pièces »). */
  disponible: boolean;
  raison?: string;
}

export interface AttractionPublique {
  id: IdAttraction;
  joueurId: IdJoueur;
  /** « La Pie ». */
  nom: string;
  /** Une phrase : ce que l’on peut y faire. */
  consigne: string;
  /** Sans `passer`, qui est toujours permis. */
  options: OptionAttraction[];
  /** Cueillette : le panier, les bonnes pommes déjà cueillies, les pommes de l’arbre (véreuse comprise). */
  cueillette?: { panier: number; cueillies: number; pommes: number };
  /** Fin du délai (ms serveur). */
  finA: number | null;
}

export interface DuelPublic {
  attaquantId: IdJoueur;
  defenseurId: IdJoueur;
  mise: number;
  /** Dés déjà lancés. */
  valeurs: Record<IdJoueur, number>;
  finA: number | null;
}

/** Ajout : quartier du plateau visé par un événement. */
export type QuartierPlateau = "potager" | "observatoire" | "port" | "verger" | "clairiere" | "grue" | "lanternes" | "caisses" | "jetee";

/** Ajout : événements du plateau (docs/superpowers/specs/2026-12-22-evenements-aleatoires.md). Liste extensible. */
export type IdEvenement =
  | "panier_garni"
  | "grand_depart"
  | "blink_brade"
  | "jour_bleu"
  | "floraison"
  | "colis_perdu"
  | "grand_arrosage"
  | "vent_dans_le_dos"
  | "citrouille_geante"
  | "vote_blink"
  | "un_de_pour_tous";

/**
 * Ajout : l’événement du plateau tel que tous le voient. `etape` : `annonce` (danger qui frappera au tour `tourFin`),
 * `choix` (réponses attendues aux téléphones), `actif` (son effet compte jusqu’à la fin du tour `tourFin`).
 */
export interface EvenementPublic {
  id: IdEvenement;
  /** « Floraison ». */
  nom: string;
  /** Une phrase complète, celle de l’annonce. */
  texte: string;
  /** Rappel court pendant le tour (« +4 pièces au Port »). */
  rappel: string;
  etape: "annonce" | "choix" | "actif";
  tourFin: number;
  /** Quartier visé. */
  quartier?: QuartierPlateau;
  /** Cases à marquer sur le plateau. */
  cases?: IdCase[];
  /** Joueurs concernés, si l’événement n’en vise que certains. */
  joueurs?: IdJoueur[];
  /** Nombre à montrer (dé commun, remise, pièces). */
  valeur?: number;
  /** Étape `choix` : joueurs qui ont répondu (jamais leur réponse), et nombre de réponses attendues. */
  repondu?: IdJoueur[];
  attendus?: number;
}

/** Ajout : une réponse possible à un événement qui demande un choix. */
export interface OptionEvenement {
  id: string;
  libelle: string;
  detail?: string;
  /** Case désignée par l’option (vote du Blink), pour la montrer sur le plateau. */
  caseId?: IdCase;
}

/**
 * Ajout : `donnees` de l’événement `scene` nommé « evenement ». `temps` : `annonce` (la nouvelle tombe), `resultat` (les
 * choix se dévoilent), `effet` (le danger annoncé frappe, ou le colis est ramassé).
 */
export interface DonneesSceneEvenement {
  id: IdEvenement;
  temps: "annonce" | "resultat" | "effet";
  nom: string;
  texte: string;
  quartier?: QuartierPlateau;
  cases?: IdCase[];
  joueurs?: IdJoueur[];
  valeur?: number;
  options?: OptionEvenement[];
  /** Temps `resultat` : option choisie par chaque joueur. */
  reponses?: Record<IdJoueur, string>;
}

export interface PiegePublic {
  caseId: IdCase;
  poseurId: IdJoueur;
  /** Dernier tour pendant lequel le piège est actif. */
  jusquAuTour: number;
}

/** L’étal, et rien de ce que l’acheteur regarde ou choisit : son achat est secret. */
export interface StationPublic {
  /**
   * `stock` : celui de l’ouverture, jamais ce qui reste, qui trahirait l’achat. `prixRemise` (ajout) : prix payé par l’acheteur
   * présent quand la remise de rattrapage s’applique.
   */
  offres: { objet: IdObjet; prix: number; stock: number; prixRemise?: number }[];
  /** Joueurs arrêtés à la Station ce tour-ci. */
  presents: IdJoueur[];
  /** Toujours null depuis le 28/12/2026 : l’acheteur prend son temps. */
  fenetreFinA: number | null;
}

// ---------- État privé (message « prive », envoyé au seul joueur concerné) ----------

export type ActionAttendue =
  | { type: "profil" }
  | { type: "attente" }
  /** Ajout (tour par tour) : début de partie, le joueur frappe son dé d’ordre de passage (`lancer_de`). */
  | { type: "de_ordre" }
  /** Sur le Blink, avec de quoi le payer. Répondre par `repondre_blink`. `reste` : pièces après l’achat. */
  | { type: "blink"; prix: number; pieces: number; reste: number }
  /** Devant une Station ou une attraction. Répondre par `repondre_halte`. */
  | { type: "halte"; lieu: LieuHalte; nom: string; description: string; enPassant: boolean }
  /** Ajout : c’est mon tour (étapes choix et dé) ; objets utilisables avant de lancer le dé. */
  | { type: "mon_tour"; objetsUtilisables: IdObjet[]; deJaLance: boolean }
  | {
      type: "route";
      /**
       * Embranchement : `direction` est la PROCHAINE CASE choisie (plus la case d’arrivée de tout le déplacement).
       * `chemin` donne la suite de cases la plus probable à partir de ce choix, pour la mini-carte.
       */
      choix: {
        direction: IdCase;
        libelle: string;
        chemin?: IdCase[];
        /** Ajout : prix à payer pour cette route (tourner le Grand Tournesol). Absent : gratuite. */
        prix?: number;
        /** Ajout : côté du Tournesol, si ce choix est une sortie de la Clairière. */
        aiguillage?: CoteTournesol;
      }[];
      parDefaut: IdCase;
    }
  /** `prix` : celui du joueur (il monte avec ses Blinks), pas le prix de base. */
  | { type: "station"; offres: OffreStation[]; achatsRestants: number }
  | { type: "cible"; objet: IdObjet; ciblesPossibles: IdJoueur[] }
  /** Ajout : le gagnant du mini-jeu choisit un objet gratuit parmi les propositions (15 s). */
  | {
      type: "objet_gratuit";
      propositions: IdObjet[];
      /** Ajout : vrai si l’inventaire est plein. Il faut alors jeter un objet (`jeter` dans `choisir_objet_gratuit`, ou `jeter_objet` avant) ou refuser. */
      inventairePlein?: boolean;
    }
  /**
   * Ajout : un événement du plateau demande un choix secret (15 s, `EtatPublic.phaseFinA`). Répondre une fois, par
   * `repondre_evenement`. Sans réponse, le serveur joue le choix par défaut.
   */
  | { type: "evenement"; evenement: IdEvenement; titre: string; consigne: string; options: OptionEvenement[] }
  /** Ajout : halte à une attraction. Répondre par `choisir_attraction` ; la Cueillette repose la question après chaque pomme. */
  | { type: "attraction"; attraction: AttractionPublique }
  /** Ajout : duel de dés, pour les deux joueurs. Répondre par `lancer_de`. */
  | { type: "duel"; adversaireId: IdJoueur; mise: number; deJaLance: boolean }
  | { type: "mini_jeu" };

/** Où l’on peut faire halte : la Station ou une attraction. */
export type LieuHalte = "boutique" | IdAttraction;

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
  /** Ajout : son pari sur le dé du joueur actif. Absent : il ne parie pas (son propre tour, « Un dé pour tous »…). */
  pari?: PariPrive;
  /** Paris d’avance et combinés sur les prochains dés. Absent : paris pas encore ouverts, ou mon propre tour. */
  parisAvance?: ParisAvancePrive;
  /** Ajout : un bot joue à la place de ce joueur pour l’instant (outil de secours) ; il retrouvera la main. */
  confie?: true;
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
  | { type: "repondre_blink"; acheter: boolean }
  | { type: "repondre_halte"; entrer: boolean }
  | { type: "station_acheter"; objet: IdObjet }
  | { type: "station_fermer" }
  /** Ajout : choix de l’objet gratuit du gagnant d’un mini-jeu. */
  | { type: "choisir_objet_gratuit"; objet: IdObjet; /** Ajout : objet de l’inventaire à jeter pour faire de la place (inventaire plein). */ jeter?: IdObjet }
  /** Ajout : jeter un objet de son inventaire (Station ouverte pour le joueur, ou objet gratuit en attente). */
  | { type: "jeter_objet"; objet: IdObjet }
  /** Ajout : refuser l’objet gratuit (inventaire plein) et recevoir la consolation en pièces. */
  | { type: "refuser_objet_gratuit" }
  /** Ajout : réponse à l’action « evenement » (`option` : un `id` parmi `options`). Une seule réponse. */
  | { type: "repondre_evenement"; option: string }
  /** Ajout : réponse à une attraction (`option` : un `id` disponible, ou `passer`). */
  | { type: "choisir_attraction"; option: string }
  /** Ajout : parier sur le dé du joueur actif, ou changer de pari, tant que `EtatPrive.pari.ouvert`. `mise` ignorée à zéro pièce. */
  | { type: "parier"; choix: ChoixPari; mise: number }
  /** Ajout : ne pas parier sur ce dé (le lancer n’attend plus ce joueur). */
  | { type: "passer_pari" }
  /** Parier d’avance : une sélection = pari simple, deux à quatre = combiné (tout juste ou rien). La mise est retirée tout de suite. */
  | { type: "parier_avance"; selections: SelectionPari[]; mise: number }
  /** Annuler un pari d’avance dont aucun dé n’est encore parti : la mise est rendue. */
  | { type: "annuler_pari_avance"; id: string };

// ---------- Événements à animer sur la Télé (message « evenements ») ----------

/**
 * Chaque événement a un identifiant unique et un type. La liste est extensible :
 * le web doit ignorer sans erreur un type qu’il ne connaît pas.
 */
export type Evenement = { id: string; tour: number } & (
  | { type: "objet_utilise"; joueurId: IdJoueur; objet: IdObjet; cible?: IdJoueur; effet: string }
  /**
   * `paris` (ajout) : présent si des paris sont en jeu sur ce dé. Ils comptent sur `valeurs[0]`, le premier dé. `tout` : ceux
   * qui misent toutes leurs pièces (5 au moins), à annoncer pendant que le dé roule.
   */
  | { type: "de"; joueurId: IdJoueur; valeurs: number[]; total: number; paris?: { tout: { joueurId: IdJoueur; mise: number }[] } }
  /**
   * Ajout : les paris se règlent, dé arrêté. Remplace les événements `pieces` et `citerne` : `pieces` et `citerne` sont les
   * nouveaux totaux. `serie` : bonnes réponses d’affilée ; `bonus` : part de `delta` due à la série. Le serveur n’attend pas
   * la télé pour cet événement : il se montre pendant que le pion part.
   */
  | { type: "paris"; resultats: { joueurId: IdJoueur; delta: number; pieces: number; serie: number; bonus: number }[]; citerne?: number }
  /** Un pari d’avance se règle : combiné gagné ou perdu, ou mise rendue (`rendu`). `pieces` : nouveau total du joueur. */
  | { type: "pari_avance"; joueurId: IdJoueur; combine: boolean; gagne: boolean; rendu?: true; delta: number; pieces: number }
  /** Une nouveauté s’ouvre à l’annonce du tour : ces cases changent de visage. Voix `nouveaute.<id>`. */
  | { type: "nouveaute"; nouveaute: IdNouveaute; titre: string; texte: string; cases: IdCase[]; dureeMs: number }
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
  | { type: "objet_gagne"; joueurId: IdJoueur; source: "station" | "cadeau" | "mini_jeu" | "chaos" | "evenement" | "serre" }
  /** `bon` : le sort est favorable. Voix `chaos.alerte`, puis `chaos.<evenementChaos>`. */
  | { type: "chaos"; joueurId: IdJoueur; evenementChaos: string; libelle: string; description: string; bon?: boolean }
  | { type: "rattrapage"; joueurId: IdJoueur; description: string }
  /** `nom` « evenement » : événement du plateau, `donnees` est un `DonneesSceneEvenement`. */
  | { type: "scene"; nom: string; dureeMs: number; donnees?: Record<string, unknown> }
  /** Ajout : le Grand Tournesol tourne. `joueurId` : celui qui a payé, null au changement de tour. */
  | { type: "tournesol"; vers: CoteTournesol; joueurId: IdJoueur | null }
  /** Ajout : des pièces coulent vers la Citerne (`joueurId` : qui les a perdues), nouveau `total`. */
  | { type: "citerne"; joueurId: IdJoueur | null; delta: number; total: number }
  /** Ajout : arrêt pile sur C0, le joueur gagne `montant` ; la Citerne repart de `total`. */
  | { type: "citerne_videe"; joueurId: IdJoueur; montant: number; total: number }
  /** Ajout : le joueur fait halte à une attraction. */
  | { type: "attraction"; joueurId: IdJoueur; attraction: IdAttraction; caseId: IdCase }
  /** Ajout : une pomme cueillie (`bonne`), le panier gardé ou perdu à la fin (`fin`). */
  | { type: "cueillette"; joueurId: IdJoueur; temps: "pomme" | "fin"; bonne: boolean; panier: number; cueillies: number }
  /** Ajout : la Pie rapporte des pièces (le vol de Blink reste la scène `vol_blink`). */
  | { type: "pie"; voleurId: IdJoueur; victimeId: IdJoueur; montant: number }
  /** Ajout : une Pousse sort de terre, ou fane (la plus ancienne laisse sa place). */
  | { type: "pousse"; joueurId: IdJoueur; caseId: IdCase; temps: "plantee" | "fanee" }
  /** Ajout : `joueurId` passe sur la Pousse de `proprietaireId` et lui verse `montant`. */
  | { type: "peage"; joueurId: IdJoueur; proprietaireId: IdJoueur; caseId: IdCase; montant: number }
  /** Ajout : duel de dés engagé, puis son résultat (`gagnantId` null : égalité). */
  | { type: "duel"; attaquantId: IdJoueur; defenseurId: IdJoueur; caseId: IdCase; mise: number }
  | { type: "duel_resultat"; attaquantId: IdJoueur; defenseurId: IdJoueur; valeurs: Record<IdJoueur, number>; gagnantId: IdJoueur | null; montant: number }
  /** Ajout : le soir tombe, tout compte double jusqu’à la fin. */
  | { type: "crepuscule"; toursRestants: number }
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
  /**
   * Ajout : l’écran du joueur dont c’est le tour, pour le téléphone montré dans un coin de la télé. Envoyé à la télé qui
   * l’a demandé, sans rien de ce que les autres joueurs ne doivent pas voir (objets, Blinks filants).
   */
  "tele:telephone": EtatPrive;
}

/** Messages envoyés par les clients. */
export interface MessagesClient {
  profil: { pseudo: string; astre: Astre; couleur: Couleur };
  /** `dureeMinutes` devient facultatif, `preset` est ajouté (facultatif) : au moins un des deux. Capitaine, lobby seulement. */
  reglages: { dureeMinutes?: DureeMinutes; preset?: PresetPartie; sonTele?: boolean; introduction?: boolean; plateau?: ChoixPlateau };
  "bot:ajouter": Record<string, never>;
  "bot:retirer": Record<string, never>;
  "joueur:retirer": { joueurId: IdJoueur };
  /** Ajout : le Capitaine met la partie en pause, ou la relance. Capitaine déconnecté : tout joueur peut relancer. */
  pause: { active: boolean };
  /** Ajout : le Capitaine donne son rang à un autre joueur connecté (pas un bot), dans toutes les phases. */
  "capitaine:donner": { joueurId: IdJoueur };
  /** Le Capitaine joue le choix par défaut à la place de ceux que l’on attend (30 s après `attente.depuis`). */
  "capitaine:passer": Record<string, never>;
  /** Voter pour passer l’écran en cours (film ou entraînement) ; ignoré si `cle` n’est plus celle de l’écran. */
  passer: { cle: string };
  /** La télé a fini le film, ou ne peut pas le jouer (`absente` : le serveur laisse le temps de lire le résumé). */
  "tele:presentation": { id: string; etat: "finie" | "absente" };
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
  /** Ajout : la télé (rôle `tele` seulement) montre, ou ne montre plus, le téléphone du joueur dont c’est le tour. */
  "tele:telephone": { affiche: boolean };
  /** Ajout : la télé (rôle `tele` seulement) n’a pas, ou plus, son plateau 3D ; le serveur n’attend alors aucun « fini » d’elle. */
  "tele:plateau": { present: boolean };
}

export type TypeMessageServeur = keyof MessagesServeur;
export type TypeMessageClient = keyof MessagesClient;
