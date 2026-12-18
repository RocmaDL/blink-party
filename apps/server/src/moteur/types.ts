// État interne du moteur. Tout est du JSON simple (pas de Map ni de classe) : l’état se sérialise tel quel
// dans les instantanés pour reprendre une partie après un redémarrage du serveur.
import type {
  Astre,
  Couleur,
  DureeMinutes,
  IdCase,
  IdJoueur,
  IdObjet,
  Phase,
  PresetPartie,
  ResultatFinal,
  SousPhaseMiniJeu,
} from "@blink/shared";

export interface StatsJoueur {
  victoiresMiniJeu: number;
  /** Rangs obtenus aux mini-jeux joués (1 = premier). */
  rangsMiniJeu: number[];
  piecesDepensees: number;
  objetsUtilises: number;
  objetsContreAutre: number;
  objetsAchetes: number;
  navettes: number;
  chaosVisites: number;
  piecesPrises: number;
  blinksAchetes: number;
  casesRouges: number;
  toursJoues: number;
}

export interface Utilisation {
  objet: IdObjet;
  cible: IdJoueur | null;
  valeur: number | null;
  ordre: number;
}

/** Modificateurs de déplacement et protections d’un joueur pour le tour courant. */
export interface ModifTour {
  deDouble: boolean;
  deChoisi: number | null;
  ancre: boolean;
  demiTour: boolean;
  cleNavette: boolean;
  bouclier: boolean;
}

export interface RouteCandidate {
  /** Case d’arrivée : sert d’identifiant de la route dans le protocole. */
  arrivee: IdCase;
  chemin: IdCase[];
  libelle: string;
}

export interface TourJoueur {
  de: number | null;
  pret: boolean;
  utilisations: Utilisation[];
  ciblePendante: IdObjet | null;
  modif: ModifTour;
  /** Valeurs finales du dé (après objets). */
  deFinal: number | null;
  valeursDe: number[];
  routes: RouteCandidate[];
  routeChoisie: IdCase | null;
  /** Peut acheter le Blink ce tour (pièces vérifiées au début du déplacement). */
  acheteurBlink: boolean;
  reponseBlink: boolean | null;
  /** Arrêté sur une case Boutique ce tour. */
  presentStation: boolean;
  stationDemandes: IdObjet[];
  stationFerme: boolean;
  /** Valeur de rattrapage déjà consommée ce tour (plafond). */
  valeurRattrapage: number;
  /** A bougé ce tour (donc subit les effets de case). */
  adeplace: boolean;
}

export interface JoueurEtat {
  id: IdJoueur;
  /** Null pour un bot. */
  appareilId: string | null;
  pseudo: string;
  astre: Astre;
  couleur: Couleur;
  estBot: boolean;
  profilValide: boolean;
  connecte: boolean;
  /** Date (ms) de la dernière connexion, pour désigner le Capitaine. */
  connecteDepuis: number | null;
  /** Ordre d’arrivée dans la salle. */
  arriveeSeq: number;
  position: IdCase | null;
  pieces: number;
  blinks: number;
  inventaire: IdObjet[];
  /** Tour d’arrivée : 0 pour les joueurs présents au lancement. */
  tourArrivee: number;
  /** Premier tour où le joueur joue (arrivée en retard : le tour suivant). */
  premierTourJeu: number;
  toursAbsence: number;
  retire: boolean;
  /** Ordre de retrait (le premier retiré finit dernier). */
  ordreRetrait: number | null;
  immuniteVol: number;
  /** Profil proposé (base de données), avant validation. */
  profilPropose: { pseudo: string; astre: Astre; couleur: Couleur } | null;
  stats: StatsJoueur;
  tour: TourJoueur;
  /** Joueur qui a rejoint comme simple spectateur après le tour 3 : jamais créé, donc absent ici. */
}

export interface PiegeEtat {
  caseId: IdCase;
  poseurId: IdJoueur;
  jusquAuTour: number;
}

export interface StationEtat {
  offres: { objet: IdObjet; stock: number; prixBase: number }[];
  presents: IdJoueur[];
  fenetreFinA: number | null;
  /** Vrai tant que la fenêtre d’achat accepte des demandes. */
  ouverte: boolean;
}

export interface MiniJeuEtat {
  id: string;
  numero: number;
  graine: number;
  sousPhase: SousPhaseMiniJeu;
  /** Joueurs qui participent (présents au lancement du mini-jeu). */
  participants: IdJoueur[];
  /** Partis pendant le mini-jeu, dans l’ordre. */
  departs: IdJoueur[];
  classement: IdJoueur[] | null;
  annule: boolean;
  faitsMarquants: string[];
}

export interface RecompensesEtat {
  gagnant: IdJoueur | null;
  propositions: IdObjet[];
  choixFait: boolean;
  /** Inventaire plein à l’ouverture : le gagnant doit jeter un objet ou refuser. */
  inventairePlein?: boolean;
}

export interface EtatMoteur {
  code: string;
  partieId: string;
  graine: number;
  rngEtat: number;
  version: number;
  phase: Phase;
  sousPhase: SousPhaseMiniJeu | null;
  tour: number;
  toursTotal: number;
  dureeMinutes: DureeMinutes;
  modeTest: boolean;
  prixBlink: number;
  rattrapageActif: boolean;
  /** Préréglage de la partie (absent d’un ancien instantané = « fete »). */
  preset: PresetPartie;
  capitaineId: IdJoueur | null;
  joueurs: JoueurEtat[];
  compteurJoueurs: number;
  caseBlink: IdCase;
  blinkAchete: boolean;
  blinkEnvole: boolean;
  pieges: PiegeEtat[];
  station: StationEtat | null;
  /** Ordre de priorité du tour : du dernier du classement au premier. */
  ordrePriorite: IdJoueur[];
  enRattrapage: IdJoueur[];
  /** Offre de la Station tirée au début du tour. */
  offreTour: { objet: IdObjet; stock: number; prixBase: number }[];
  categoriesBlinksFilants: string[];
  compteurEvenements: number;
  compteurUtilisations: number;
  /** Tirage unique par tour pour départager les égalités (ordre de priorité reproductible). */
  tirage: Record<IdJoueur, number>;
  scenesCeTour: number;
  miniJeu: MiniJeuEtat | null;
  historiqueMiniJeux: string[];
  recompenses: RecompensesEtat | null;
  maintenantServeur: number;
  phaseFinA: number | null;
  debutPartieA: number | null;
  fin: ResultatFinal | null;
  /** Dernière phase atteinte par la partie : sert à terminer proprement. */
  termineLe: number | null;
  /** Fenêtre des objets (sans le dé) : fin en ms serveur, ou null. */
  fenetreObjetsFinA: number | null;
}
