// État interne du moteur. Tout est du JSON simple (pas de Map ni de classe) : l’état se sérialise tel quel
// dans les instantanés pour reprendre une partie après un redémarrage du serveur.
import type {
  Astre,
  EtapeTourJoueur,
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

/** Choix possible à un embranchement : la prochaine case, identifiant du choix dans le protocole. */
export interface RouteCandidate {
  suivante: IdCase;
  /** Suite de cases la plus probable à partir de ce choix (pour la mini-carte), `suivante` comprise. */
  chemin: IdCase[];
  libelle: string;
}

export interface TourJoueur {
  /** Dé tiré au lancer (avant les objets qui le modifient). */
  de: number | null;
  utilisations: Utilisation[];
  ciblePendante: IdObjet | null;
  modif: ModifTour;
  /** Valeurs finales du dé (après objets). */
  deFinal: number | null;
  valeursDe: number[];
  /** Choix de l’embranchement en cours (étape `route`). */
  routes: RouteCandidate[];
  /** Prochaine case choisie à l’embranchement, consommée par le déplacement. */
  routeChoisie: IdCase | null;
  /** Le Blink a été proposé à ce joueur ce tour (il l’a acheté ou refusé). */
  acheteurBlink: boolean;
  /** Pause prévue à la fin de la course en cours : embranchement, ou proposition du Blink. */
  pause: "route" | "blink" | null;
  /** Événements du choix (objets utilisés) à faire jouer à la télé avant le dé. */
  evenementsChoix: string[];
  /** Le pion s’est arrêté, à l’arrivée, sur la case du Blink (l’effet bleu est alors suspendu). */
  arriveSurBlink: boolean;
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
  /** Date (ms) de la dernière déconnexion, pour le délai de grâce du Capitaine (absent des anciens instantanés). */
  deconnecteDepuis?: number | null;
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
  /** Identifiant du plateau nécessaire pour restaurer le graphe associé. */
  plateauId?: string;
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
  /** Son de la télé activé (absent d’un ancien instantané = vrai). */
  sonTele?: boolean;
  /** Introduction de début de partie activée (absent d’un ancien instantané = vrai). */
  introductionActive?: boolean;
  /**
   * Étape de l’introduction en cours (phase `introduction`), null hors phase. `appuis` : humains qui ont appuyé sur
   * « Je suis prêt » (les bots et les absents comptent prêts sans appui). Absent d’un ancien instantané.
   */
  intro?: { etape: "regles" | "prets" | "visite"; appuis: IdJoueur[] } | null;
  /** Notions déjà présentées dans cette partie (« une notion, un moment »), remis à zéro au lancement. */
  notionsVues?: string[];
  /** Notion en cours d’affichage, remise à null à l’étape suivante. */
  notionEnCours?: { notion: string; texte: string; premiere: boolean } | null;
  capitaineId: IdJoueur | null;
  joueurs: JoueurEtat[];
  compteurJoueurs: number;
  caseBlink: IdCase;
  blinkAchete: boolean;
  blinkEnvole: boolean;
  pieges: PiegeEtat[];
  station: StationEtat | null;
  /** Ordre de passage fixé au début de la partie (dé d’ordre) ; un arrivant en retard s’ajoute à la fin. */
  ordre: IdJoueur[];
  /** Position dans `ordre` du joueur dont c’est le tour (−1 avant le premier du tour). */
  indexJoueurActif: number;
  /** Vrai quand l’annonce de la manche a déjà compté la manche (`tour += 1`) : une reprise ne la recompte pas. */
  annonceFaite: boolean;
  joueurActifId: IdJoueur | null;
  etape: EtapeTourJoueur | null;
  pasRestants: number | null;
  /** Dé d’ordre de passage : tous les jets de chaque joueur (un de plus à chaque relance d’égalité). */
  ordreJets: Record<IdJoueur, number[]>;
  /** Joueurs qui doivent encore lancer le dé d’ordre dans la manche de dé en cours. */
  ordreAttendus: IdJoueur[];
  /** Ordre de priorité du tour : du dernier du classement au premier (mini-jeu et départages). */
  ordrePriorite: IdJoueur[];
  enRattrapage: IdJoueur[];
  /** Offre de la Station tirée au début du tour. */
  offreTour: { objet: IdObjet; stock: number; prixBase: number }[];
  categoriesBlinksFilants: string[];
  compteurEvenements: number;
  /**
   * Époque des identifiants d’événements : incrémentée à chaque reprise (redémarrage du serveur), pour que les
   * identifiants émis après la reprise ne répètent jamais ceux d’avant (la télé filtre les doublons par identifiant).
   * Absente d’un ancien instantané = 0.
   */
  epoqueEvenements?: number;
  /**
   * Jeton secret de la télé créatrice : une télé ne (re)prend le rôle `tele` qu’en le présentant. Absent d’un ancien
   * instantané (toute télé est alors acceptée, voir PartieRoom). Jamais diffusé dans l’état public.
   */
  jetonTele?: string;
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
}
