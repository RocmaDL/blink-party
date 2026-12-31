// État interne du moteur. Tout est du JSON simple (pas de Map ni de classe) : l’état se sérialise tel quel
// dans les instantanés pour reprendre une partie après un redémarrage du serveur.
import type {
  Astre,
  ChoixPlateau,
  EtapeTourJoueur,
  IdAttraction,
  CoteTournesol,
  Couleur,
  DureeMinutes,
  IdCase,
  IdEvenement,
  IdJoueur,
  IdObjet,
  LieuHalte,
  MonPari,
  OptionAttraction,
  OptionEvenement,
  ParisAvancePrive,
  Phase,
  PresetPartie,
  QuartierPlateau,
  ResultatFinal,
  ResultatPari,
  SousPhaseMiniJeu,
  TicketPari,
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
  /** Prix pour tourner le Grand Tournesol vers cette sortie ; absent : route gratuite. */
  prix?: number;
  /** Côté du Tournesol, si ce choix est une sortie de la Clairière. */
  aiguillage?: CoteTournesol;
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
  /** Ce joueur a pris un Blink ce tour-ci (un seul par tour). */
  acheteurBlink: boolean;
  /** Pause prévue à la fin de la course en cours : embranchement, Blink, ou halte (Station, attraction). */
  pause: "route" | "blink" | "halte" | null;
  /** Événements du choix (objets utilisés) à faire jouer à la télé avant le dé. */
  evenementsChoix: string[];
  /** Heure prévue de leur fin à la télé (ms) : le dé n’attend que ce qu’il en reste. */
  evenementsChoixFinA?: number;
  /** Le pion s’est arrêté, à l’arrivée, sur la case du Blink (l’effet bleu est alors suspendu). */
  arriveSurBlink: boolean;
  /** A vu une Station ce tour-ci : il y est entré, ou il a passé. */
  presentStation: boolean;
  stationDemandes: IdObjet[];
  stationFerme: boolean;
  /** Attractions déjà vues ce tour-ci, visitées ou passées : une halte de chaque sorte au plus. */
  attractions: IdAttraction[];
  /** Case du Blink où une Pousse attend son péage : la question du Blink passe avant. */
  peageDu: IdCase | null;
  /** L’effet de sa case l’a emmené ailleurs (téléportation, recul, échange de places) : pas de duel. */
  deplaceForce: boolean;
  /** Valeur de rattrapage déjà consommée ce tour (plafond). */
  valeurRattrapage: number;
  /** A bougé ce tour (donc subit les effets de case). */
  adeplace: boolean;
  /** A frappé son dé, qui attend la fin des paris (paris-moteur.ts). */
  lancerDemande?: boolean;
  /** Chaos « Un tour de plus » : ce joueur rejoue dès que ce tour est fini (chaos-moteur.ts). */
  rejouera?: boolean;
  /** En prison : ce tour est sauté, il n’y a pas de dé. */
  saute?: boolean;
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
  /** Paris : bonnes réponses d’affilée. Absent d’un ancien instantané : 0. */
  serieParis?: number;
  /**
   * Ce que la case Chaos lui laisse (chaos-moteur.ts). Absent : rien. `dernierMauvais` : son dernier tirage était mauvais, le
   * prochain sera bon. `prison` : son prochain tour saute. `rejoue` : il joue en ce moment son tour de plus.
   */
  chaos?: { dernierMauvais?: boolean; prison?: boolean; rejoue?: boolean };
  /**
   * Un bot joue à sa place le temps d’un dépannage (outil de secours) : `estBot` est vrai, l’appareil garde la place.
   * `connecte` retient si le téléphone est là, pour le lui rendre. Absent : le joueur joue lui-même.
   */
  confie?: { connecte: boolean } | null;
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
  /** Vrai tant que la fenêtre d’achat accepte des demandes. */
  ouverte: boolean;
}

/** Halte proposée au joueur actif (halte-moteur.ts), jusqu’à sa réponse. */
export interface HalteEtat {
  joueurId: IdJoueur;
  lieu: LieuHalte;
  nom: string;
  caseId: IdCase;
}

/** Pousse plantée par un joueur (pousses-moteur.ts). */
export interface PousseEtat {
  caseId: IdCase;
  joueurId: IdJoueur;
  /** Tour de table où elle a été plantée : son âge fait son péage. Absent : elle ne grandit pas (ancien plateau, vieille sauvegarde). */
  tour?: number;
}

/** Halte en cours à une attraction (attraction-moteur.ts), pendant l’étape `attraction` du joueur actif. */
export interface AttractionEtat {
  id: IdAttraction;
  /** Vrai tant qu’une question attend sa réponse. */
  ouverte: boolean;
  /** La question se repose après l’effet en cours (Cueillette). */
  encore: boolean;
  /** Ce qui était proposé, gardé à l’écran pendant que l’effet se joue. */
  options: OptionAttraction[];
  /** Cueillette : pièces du panier et bonnes pommes. */
  panier?: number;
  cueillies?: number;
}

/** Duel de dés en cours (duel-moteur.ts), pendant l’étape `duel`. */
export interface DuelEtat {
  attaquantId: IdJoueur;
  defenseurId: IdJoueur;
  mise: number;
  /** Vrai tant que les dés sont attendus. */
  ouvert: boolean;
  valeurs: Record<IdJoueur, number>;
}

/** Paris sur le dé du joueur actif (paris-moteur.ts), de l’ouverture au joueur suivant. */
export interface ParisEtat {
  /** Heure d’ouverture : le dé attend `paris_min` au plus à partir de là. */
  ouvertsA: number;
  /** Le dé est parti. */
  ferme: boolean;
  /** Dé choisi : mises rendues. */
  rendu: boolean;
  mises: Record<IdJoueur, MonPari>;
  /** Ont dit « Je passe ». */
  passes: IdJoueur[];
  /** Null tant que le dé n’est pas arrêté à la télé. */
  resultats: Record<IdJoueur, ResultatPari> | null;
}

/** Un ticket de paris d’avance (paris-avance-moteur.ts). La mise est déjà retirée. */
export interface TicketEtat {
  id: string;
  joueurId: IdJoueur;
  mise: number;
  selections: TicketPari["selections"];
}

export interface ParisAvanceEtat {
  /** Dernier numéro de ticket donné. */
  compteur: number;
  tickets: TicketEtat[];
  /** Tickets réglés depuis peu, du plus récent au plus ancien. */
  derniers: Record<IdJoueur, ParisAvancePrive["derniers"]>;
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
  /** Ont voté « Passer » pendant l’entraînement. Absent d’un ancien instantané : personne. */
  passes?: IdJoueur[];
}

/** Film de présentation en cours (presentation-moteur.ts). */
export interface PresentationEtat {
  /** Clé du catalogue (`PRESENTATIONS` de @blink/shared). */
  id: string;
  /** Ont voté « Passer ». */
  passes: IdJoueur[];
  /** Le serveur passe à la suite à cette heure-là, même si la télé ne dit rien. */
  finA: number;
  /** La télé n’a pas pu lire le film : elle montre le titre et le résumé. */
  absente?: boolean;
  /** La télé a dit « finie » pendant une pause : le film s’arrête à la reprise. */
  finie?: boolean;
}

export interface RecompensesEtat {
  gagnant: IdJoueur | null;
  propositions: IdObjet[];
  choixFait: boolean;
  /** Inventaire plein à l’ouverture : le gagnant doit jeter un objet ou refuser. */
  inventairePlein?: boolean;
}

/** Événement du plateau en cours ou annoncé (evenements-moteur.ts). Un seul à la fois. */
export interface EvenementEtat {
  id: IdEvenement;
  nom: string;
  texte: string;
  rappel: string;
  /** `annonce` : danger qui frappe au début du tour `tourFin` ; `actif` : effet qui compte jusqu’à la fin de `tourFin`. */
  etape: "annonce" | "choix" | "actif";
  tourFin: number;
  quartier?: QuartierPlateau;
  cases?: IdCase[];
  joueurs?: IdJoueur[];
  valeur?: number;
  options?: OptionEvenement[];
  /** Étape `choix` : réponses reçues, secrètes jusqu’au résultat. */
  reponses?: Record<IdJoueur, string>;
}

export interface EtatMoteur {
  code: string;
  partieId: string;
  /** Identifiant du plateau nécessaire pour restaurer le graphe associé. */
  plateauId?: string;
  /** Choix du Capitaine au lobby (« hasard » compris : `plateauId` garde le plateau tiré). Absent : partie d’avant ce choix. */
  choixPlateau?: ChoixPlateau;
  graine: number;
  rngEtat: number;
  version: number;
  phase: Phase;
  sousPhase: SousPhaseMiniJeu | null;
  tour: number;
  toursTotal: number;
  dureeMinutes: DureeMinutes;
  modeTest: boolean;
  rattrapageActif: boolean;
  /** Préréglage de la partie (absent d’un ancien instantané = « fete »). */
  preset: PresetPartie;
  /** Son de la télé activé (absent d’un ancien instantané = vrai). */
  sonTele?: boolean;
  /** Introduction de début de partie activée (absent d’un ancien instantané = vrai). */
  introductionActive?: boolean;
  /** Film de présentation en cours, ou null (absent d’un ancien instantané). La phase rejouée relance le film. */
  presentation?: PresentationEtat | null;
  /**
   * Films déjà montrés dans cette partie (`<id>`) et entraînements déjà joués (`entrainement:<id>`) : après un
   * redémarrage du serveur, rien ne se rejoue. Remis à zéro au lancement.
   */
  presentationsVues?: string[];
  /**
   * Album de la partie : jeton de sa page et nombre de souvenirs gardés. Les souvenirs eux-mêmes sont en base, jamais
   * dans l’état. Absent d’un ancien instantané : créé au premier souvenir.
   */
  souvenirs?: { jeton: string; nombre: number } | null;
  /**
   * Astuces déjà passées dans cette partie, une fois par passage (notions.ts) : deux passages au plus. Remis à zéro au
   * lancement.
   */
  notionsVues?: string[];
  /** Notion en cours d’affichage, remise à null à l’étape suivante. */
  notionEnCours?: { notion: string; texte: string; premiere: boolean } | null;
  capitaineId: IdJoueur | null;
  /** Joueur à qui un Capitaine a donné son rang : il passe avant le premier arrivé. Absent tant que personne ne l’a fait. */
  capitaineChoisi?: IdJoueur | null;
  joueurs: JoueurEtat[];
  compteurJoueurs: number;
  caseBlink: IdCase;
  blinkAchete: boolean;
  blinkEnvole: boolean;
  pieges: PiegeEtat[];
  /** Sortie de la Clairière ouverte par le Grand Tournesol. */
  tournesol: CoteTournesol;
  /** Pièces dans la Citerne. */
  citerne: number;
  /** Pousses des joueurs, de la plus ancienne à la plus récente. */
  pousses: PousseEtat[];
  /** Depuis quand on attend la décision en cours (attente-moteur.ts). Ne vaut que tant que l’on attend quelqu’un. */
  attenteDepuis?: number;
  /** Questions de l’étape `blink` et de l’étape `halte`, jusqu’à la réponse. Absents d’un ancien instantané. */
  blinkPropose?: { joueurId: IdJoueur; prix: number } | null;
  halte?: HalteEtat | null;
  attraction: AttractionEtat | null;
  duel: DuelEtat | null;
  /** Absent d’un ancien instantané, ou null : pas de pari sur ce dé. */
  paris?: ParisEtat | null;
  /** Paris d’avance et combinés en cours. Absent d’un ancien instantané, ou null : aucun. */
  parisAvance?: ParisAvanceEtat | null;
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
  /** Mini-jeu tiré à l’entrée de `transition_mini_jeu`, pour la roue de la télé (absent d’une sauvegarde plus ancienne). */
  roue?: { tireId: string; choix: string[]; arretA: number | null } | null;
  historiqueMiniJeux: string[];
  recompenses: RecompensesEtat | null;
  /** Événement du plateau en cours ou annoncé (absent d’un ancien instantané = aucun). */
  evenement?: EvenementEtat | null;
  /** Événements déjà tirés dans cette partie, dans l’ordre (absent d’un ancien instantané = aucun). */
  evenementsVus?: IdEvenement[];
  maintenantServeur: number;
  phaseFinA: number | null;
  debutPartieA: number | null;
  fin: ResultatFinal | null;
  /** Dernière phase atteinte par la partie : sert à terminer proprement. */
  termineLe: number | null;
  /**
   * Pause (moteur/secours.ts), ou null. Enregistrée avec le point de reprise : une partie en pause le reste après un
   * redémarrage du serveur. `depuis` est à l’heure de la montre. `par` : posée par le Capitaine, qui peut la lever ;
   * absent, c’est l’outil de secours.
   */
  pause?: { depuis: number; message: string | null; par?: "capitaine" } | null;
  /** Numéro de la dernière sauvegarde (`snapshot`) : ne recule jamais, même après un retour en arrière. */
  numeroSauvegarde?: number;
}
