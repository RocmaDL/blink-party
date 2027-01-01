// Moteur d’une partie : machine à états des phases, règles, minuteurs. TypeScript pur, sans Colyseus ni réseau :
// toute sortie passe par l’écouteur, toute entrée par les méthodes publiques, tout temps par l’horloge injectée.
import {
  ASTRES,
  COULEURS,
  COULEUR_PAR_DEFAUT,
  DUREES_MINUTES,
  DUREE_MINUTES_DEFAUT,
  JOUEURS_MAX,
  JOUEURS_MIN,
  PLATEAUX_PROPOSES,
  PSEUDO_MAX,
  tournesolAuTour,
  type ActionJoueur,
  type Astre,
  type ChoixPlateau,
  type Couleur,
  type DureeMinutes,
  type EtatPrive,
  type EtatPublic,
  type Evenement,
  type IdJoueur,
  type Phase,
} from "@blink/shared";
import { randomUUID } from "node:crypto";
import { REGISTRE_BONUS } from "../bonus/index.js";
import { GestionnaireBots } from "../bots/bots.js";
import type { InstanceMiniJeu, ModuleMiniJeu } from "../mini-jeux/contrat.js";
import { Alea, deriverGraine, graineAleatoire } from "./alea.js";
import type { ApiObjets, EvenementSansId } from "./api.js";
import { creerApi } from "./api-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { executerAction } from "./actions.js";
import { passerAttente } from "./attente-moteur.js";
import type { Horloge, Minuteur } from "./horloge.js";
import { HorlogePartie } from "./horloge-partie.js";
import { passerIntroduction } from "./introduction.js";
import { reunirPassages } from "./notions.js";
import { entrerPhase, reevaluerFermetures } from "./phases.js";
import { GRAPHE, graphePourPlateauId, type GraphePlateau } from "./plateau.js";
import { DUREES, REGLAGES, plafonnerTours, toursPour, type Durees, type Reglages } from "./reglages.js";
import {
  oublierPresentation,
  presentationTeleArrivee,
  recevoirPresentationTele,
  recompterPresentation,
  voterPresentation,
  type PresentationEnCours,
} from "./presentation-moteur.js";
import { nettoyerPseudo } from "./pseudo.js";
import { nouvelAlbum, type SouvenirsPartie } from "./souvenirs-moteur.js";
import { recevoirFiniTele, replanifierAttenteTele, verifierAttenteTele, type AttenteTele } from "./synchro-tele.js";
import type { EtatMoteur, JoueurEtat, StatsJoueur, TourJoueur } from "./types.js";
import { construireEtatMiroir, construireEtatPrive, construireEtatPublic } from "./vues.js";
import { abandonnerMiniJeu, messageMiniJeu, recompterEntrainement, verifierMinimumMiniJeu, voterEntrainement } from "./mini-jeu-moteur.js";

export interface EcouteurPartie {
  etat?(etat: EtatPublic): void;
  prive?(joueurId: IdJoueur, etat: EtatPrive): void;
  /** L’écran du joueur dont c’est le tour, pour la télé qui l’a demandé (`montrerTelephone`). */
  miroir?(etat: EtatPrive): void;
  evenements?(evenements: Evenement[]): void;
  vueMiniJeu?(cible: { tele: true } | { joueurId: IdJoueur }, miniJeuId: string, vue: unknown): void;
  erreur?(joueurId: IdJoueur, erreur: { code: string; message: string }): void;
  /** Appelé au début de chaque phase (état avant l’entrée dans la phase) et à chaque changement du lobby. */
  instantane?(etat: EtatMoteur): void;
  /** Un joueur a validé son profil : à retenir pour son appareil. */
  profil?(appareilId: string, profil: { pseudo: string; astre: Astre; couleur: Couleur }): void;
  /** Souvenirs d’un mini-jeu (dessins, mèmes), déjà vérifiés : à enregistrer pour l’album de la partie. */
  souvenirs?(album: SouvenirsPartie): void;
}

export interface OptionsPartie {
  code: string;
  horloge: Horloge;
  graine?: number;
  partieId?: string;
  reglages?: Reglages;
  durees?: Partial<Durees>;
  plateau?: GraphePlateau;
  ecouteur?: EcouteurPartie;
  /** Faux pour désactiver les bots (tests de règles précis). Vrai par défaut. */
  botsActifs?: boolean;
  /** Faux pour désactiver le rattrapage (préréglage « Compétition »). */
  rattrapage?: boolean;
}

export interface ResultatEntree {
  joueurId: IdJoueur | null;
  /** Vrai si le client n’a pas de place : il regarde sans jouer. */
  spectateur: boolean;
  nouveau: boolean;
}

/** Instance de mini-jeu en cours, hors de l’état sérialisé. */
export interface MiniJeuEnCours {
  module: ModuleMiniJeu;
  instance: InstanceMiniJeu;
  derniereVueTele: unknown;
  dernieresVues: Map<IdJoueur, unknown>;
}

/** Sauvegarde gardée en mémoire (outil de secours) : l’état d’avant une phase ou le tour d’un joueur, sérialisé. */
export interface Sauvegarde {
  numero: number;
  /** Heure de la montre. */
  heure: number;
  etat: string;
}

/** Ligne du journal de la partie (outil de secours), à l’heure de la montre : un événement du jeu, ou une phrase. */
export type EntreeJournal = { a: number } & ({ evenement: Evenement } | { genre: "action" | "refus" | "connexion" | "secours"; texte: string });

const SAUVEGARDES_GARDEES = 40;
const JOURNAL_GARDE = 400;

export function nouveauxStats(): StatsJoueur {
  return {
    victoiresMiniJeu: 0,
    rangsMiniJeu: [],
    piecesDepensees: 0,
    objetsUtilises: 0,
    objetsContreAutre: 0,
    objetsAchetes: 0,
    navettes: 0,
    chaosVisites: 0,
    piecesPrises: 0,
    blinksAchetes: 0,
    casesRouges: 0,
    toursJoues: 0,
  };
}

export function nouveauTourJoueur(): TourJoueur {
  return {
    de: null,
    utilisations: [],
    ciblePendante: null,
    modif: { deDouble: false, deChoisi: null, ancre: false, demiTour: false, cleNavette: false, bouclier: false },
    deFinal: null,
    valeursDe: [],
    routes: [],
    routeChoisie: null,
    acheteurBlink: false,
    arriveSurBlink: false,
    pause: null,
    evenementsChoix: [],
    presentStation: false,
    attractions: [],
    peageDu: null,
    deplaceForce: false,
    stationDemandes: [],
    stationFerme: false,
    valeurRattrapage: 0,
    adeplace: false,
  };
}

const PSEUDOS_BOTS = ["Orion", "Vega", "Nova", "Lyra", "Sirius", "Atlas", "Pixel", "Cosmo", "Titan", "Pluton"];

const DELAI_GRACE_CAPITAINE_MS = 60_000;
/** Après un redémarrage du serveur, le temps laissé aux téléphones pour revenir avant de jouer à leur place. */
const GRACE_REPRISE_MS = 15_000;
/** Dit à la télé pendant ce temps-là. */
const ATTENTE_RETOUR = "On attend que tout le monde revienne.";
/** Temps d’affichage à la télé de « Léa devient Capitaine. » */
const ANNONCE_CAPITAINE_MS = 6_000;

/** Plateau d’une nouvelle partie tant que le Capitaine n’a rien choisi. */
export const PLATEAU_PAR_DEFAUT = PLATEAUX_PROPOSES[0];

const estPropose = (id: unknown): id is (typeof PLATEAUX_PROPOSES)[number] => (PLATEAUX_PROPOSES as readonly unknown[]).includes(id);

/** Options de `Partie.restaurer`. */
export interface OptionsReprise {
  /**
   * Vrai pour suspendre la partie reprise tant qu’aucun humain n’est revenu : la phase n’est rejouée (minuteurs,
   * bots) qu’au premier retour d’un humain. Faux par défaut (moteur seul, tests) : la partie repart aussitôt et les
   * absents jouent en automatique. La salle Colyseus l’active (voir PartieRoom).
   */
  attendreRetourHumain?: boolean;
}

export class Partie {
  readonly s: EtatMoteur;
  readonly rng: Alea;
  readonly botRng: Alea;
  readonly horloge: HorlogePartie;
  /** Plateau de la partie. Il ne change qu’au lobby (`definirPlateau`). */
  private grapheActuel: GraphePlateau;
  readonly reglages: Reglages;
  readonly durees: Durees;
  readonly api: ApiObjets;
  readonly bots: GestionnaireBots;
  readonly botsActifs: boolean;
  private readonly rattrapageOption: boolean;
  ecouteur: EcouteurPartie;

  /** Télés connectées (rôle `tele`) : sans télé, le serveur n’attend pas de « fini » (synchro-tele.ts). */
  nbTeles = 0;
  /** Parmi elles, les télés sans plateau 3D (carte graphique en panne, navigateur trop ancien) : elles ne diront pas « fini ». */
  private nbTelesSansPlateau = 0;
  /** Attente du « fini » de la télé en cours (hors état sérialisé). */
  attenteTele: AttenteTele | null = null;
  /** « Fini » de la télé reçus avant que le serveur ne les attende (hors état sérialisé, synchro-tele.ts). */
  finisTele: string[] = [];
  /** Suite et minuteur du film de présentation en cours (hors état sérialisé). */
  presentationEnCours: PresentationEnCours | null = null;
  /** Notion présentée dans le lot d’événements en cours (hors état sérialisé) : lue puis vidée par `attendreTele`. */
  notionLot: { dureeMs: number; ids: string[] } | null = null;
  /** Minuteurs de la phase en cours, annulés à chaque changement de phase. */
  minuteurs: Minuteur[] = [];
  minuteursBots: Minuteur[] = [];
  /** Délai de grâce du Capitaine déconnecté : à l’échéance, le rôle est réévalué. Survit aux changements de phase. */
  private minuteurCapitaine: Minuteur | null = null;
  /** Coup des absents (et des bots en panne) sur la décision en cours, hors état sérialisé (attente-moteur.ts). */
  minuteursAttente: Minuteur[] = [];
  /** Événements à diffuser au prochain envoi. */
  fileEvenements: Evenement[] = [];
  /** Effets de case différés (déplacements forcés, échanges), appliqués après les effets de case. */
  deplacementsForces: { id: IdJoueur; vers: string }[] = [];
  echangesDifferes: { a: IdJoueur; b: IdJoueur }[] = [];
  /** Pertes regroupées en un seul versement à la Citerne (`verserEnsemble`), ou null (hors état sérialisé). */
  versementGroupe: number | null = null;
  miniJeuEnCours: MiniJeuEnCours | null = null;

  private profondeur = 0;
  private sale = false;
  private dernierPublic = "";
  private derniersPrives = new Map<IdJoueur, string>();
  private telephoneMontre = false;
  private dernierMiroir = "";

  constructor(options: OptionsPartie, etatRestaure?: EtatMoteur) {
    this.horloge = new HorlogePartie(options.horloge);
    const grapheInstantane = etatRestaure ? graphePourPlateauId(etatRestaure.plateauId) : null;
    if (etatRestaure && !grapheInstantane) {
      throw new Error(`Plateau absent ou inconnu dans l’instantané : ${etatRestaure.plateauId ?? "non renseigné"}`);
    }
    this.grapheActuel = grapheInstantane ?? options.plateau ?? GRAPHE;
    this.reglages = options.reglages ?? REGLAGES;
    this.durees = { ...DUREES, ...options.durees };
    this.ecouteur = options.ecouteur ?? {};
    this.botsActifs = options.botsActifs ?? true;
    this.rattrapageOption = options.rattrapage ?? true;
    if (etatRestaure) {
      this.s = etatRestaure;
    } else {
      const graine = options.graine ?? graineAleatoire();
      this.s = {
        code: options.code,
        partieId: options.partieId ?? randomUUID(),
        plateauId: this.graphe.plateau.id,
        ...(estPropose(this.graphe.plateau.id) ? { choixPlateau: this.graphe.plateau.id } : {}),
        graine,
        rngEtat: graine,
        version: 0,
        phase: "lobby",
        sousPhase: null,
        tour: 0,
        toursTotal: 0,
        dureeMinutes: DUREE_MINUTES_DEFAUT,
        modeTest: false,
        rattrapageActif: false,
        preset: "fete",
        introductionActive: true,
        presentation: null,
        presentationsVues: [],
        souvenirs: null,
        notionsVues: [],
        notionEnCours: null,
        capitaineId: null,
        joueurs: [],
        compteurJoueurs: 0,
        caseBlink: this.graphe.emplacementsBlink[0] ?? "A1",
        blinkAchete: false,
        blinkEnvole: false,
        pieges: [],
        tournesol: tournesolAuTour(1),
        citerne: this.reglages.attractions.citerne.depart,
        pousses: [],
        attraction: null,
        duel: null,
        station: null,
        ordre: [],
        indexJoueurActif: -1,
        annonceFaite: false,
        joueurActifId: null,
        etape: null,
        pasRestants: null,
        ordreJets: {},
        ordreAttendus: [],
        ordrePriorite: [],
        enRattrapage: [],
        offreTour: [],
        categoriesBlinksFilants: [],
        compteurEvenements: 0,
        epoqueEvenements: 0,
        jetonTele: randomUUID(),
        compteurUtilisations: 0,
        tirage: {},
        scenesCeTour: 0,
        miniJeu: null,
        historiqueMiniJeux: [],
        recompenses: null,
        evenement: null,
        evenementsVus: [],
        maintenantServeur: this.horloge.maintenant(),
        phaseFinA: null,
        debutPartieA: null,
        fin: null,
        termineLe: null,
      };
    }
    this.rng = new Alea(this.s.rngEtat);
    this.botRng = new Alea(deriverGraine(this.s.graine, 777));
    this.api = creerApi(this);
    this.bots = new GestionnaireBots(this);
    this.s.categoriesBlinksFilants = this.categoriesApplicables();
    if (!etatRestaure) this.recalculerReglagesLobby();
  }

  get graphe(): GraphePlateau {
    return this.grapheActuel;
  }

  /**
   * Reprend une partie sauvegardée : tous les humains sont déconnectés jusqu’à leur retour, et la phase en cours
   * recommence à son début (US-41).
   */
  static restaurer(options: OptionsPartie, etat: EtatMoteur, reprise: OptionsReprise = {}): Partie {
    const copie = JSON.parse(JSON.stringify(etat)) as EtatMoteur;
    copie.preset ??= "fete";
    // Nouvelle époque d’identifiants : les événements émis après la reprise ne répètent pas ceux d’avant l’arrêt.
    copie.epoqueEvenements = (copie.epoqueEvenements ?? 0) + 1;
    // Instantané d’avant l’introduction et les notions : réglage actif, aucune notion vue.
    copie.introductionActive ??= true;
    // La phase rejouée relance elle-même son film, s’il n’a pas déjà été vu.
    copie.presentation = null;
    copie.presentationsVues ??= [];
    copie.souvenirs ??= null;
    copie.notionsVues ??= [];
    copie.notionEnCours ??= null;
    // Instantané d’avant les événements du plateau : aucun en cours, aucun déjà tiré.
    copie.evenement ??= null;
    copie.evenementsVus ??= [];
    // Instantané d’avant la Clairière et les attractions : le plateau est comme au lancement.
    copie.tournesol ??= tournesolAuTour(copie.tour);
    copie.citerne ??= (options.reglages ?? REGLAGES).attractions.citerne.depart;
    copie.pousses ??= [];
    copie.attraction = null; // le tour du joueur actif recommence à son début
    copie.duel = null;
    for (const j of copie.joueurs) j.tour.attractions ??= [];
    migrerEtatSimultane(copie);
    for (const j of copie.joueurs) {
      if (!j.estBot) {
        j.connecte = false;
        j.connecteDepuis = null;
        j.deconnecteDepuis = options.horloge.maintenant();
      }
    }
    replacerSurLePlateau(copie, graphePourPlateauId(copie.plateauId));
    const partie = new Partie(options, copie);
    if (copie.phase === "lobby") partie.assurerUnChoix();
    // La reprise recommence à ce point : un second arrêt pendant la reprise enregistre le même point.
    partie.pointReprise = JSON.stringify(copie);
    if (copie.phase !== "lobby" && copie.numeroSauvegarde) partie.sauvegardes = [{ numero: copie.numeroSauvegarde, heure: options.horloge.maintenant(), etat: partie.pointReprise }];
    // Une partie en pause au moment de l’arrêt le reste : c’est la commande de reprise qui rejouera la phase.
    if (copie.pause) partie.horloge.suspendre();
    // Enregistré tout de suite : un nouvel arrêt brutal reprendrait à l’époque suivante, jamais à la même.
    partie.ecouteur.instantane?.(copie);
    const suspendre = (reprise.attendreRetourHumain === true || !!copie.pause) && copie.phase !== "lobby" && copie.phase !== "podium";
    partie.transaction(() => {
      partie.verifierCapitaine();
      if (suspendre) partie.repriseEnAttente = true;
      else if (copie.phase !== "lobby") entrerPhase(partie);
    });
    return partie;
  }

  /**
   * Partie reprise suspendue : aucun humain n’est encore revenu, la phase n’a pas été rejouée (aucun minuteur, aucun
   * bot). Le premier humain qui revient (ou qui arrive) la relance (`relancerReprise`) ; un mini-jeu attend les autres. Même état après un retour à une
   * sauvegarde (moteur/secours.ts) : la phase est rejouée à la fin de la pause.
   */
  repriseEnAttente = false;
  /** Jusqu’à cette heure, un humain déconnecté est seulement en train de revenir : rien ne se joue à sa place. */
  graceJusquA = 0;

  /** Court à partir du premier retour, tant qu’un mini-jeu repris attend le reste de la table. */
  private minuteurReprise: Minuteur | null = null;

  /**
   * Relance une partie reprise suspendue : la phase en cours recommence à son début. Un mini-jeu se joue tous ensemble et
   * n’attend personne une fois parti : il laisse d’abord aux autres `GRACE_REPRISE_MS` pour revenir, sauf si l’on force.
   */
  relancerReprise(force = false): void {
    if (!this.repriseEnAttente || this.enPause) return;
    if (!force && this.s.phase === "mini_jeu" && this.humainsManquants() > 0) {
      if (this.minuteurReprise) return;
      this.annoncer(ATTENTE_RETOUR, GRACE_REPRISE_MS);
      this.minuteurReprise = this.planifier(GRACE_REPRISE_MS, () => {
        this.minuteurReprise = null;
        // Tout le monde est reparti entre-temps : le prochain retour relancera.
        if (this.s.joueurs.some((j) => !j.estBot && j.connecte)) this.relancerReprise(true);
      });
      return;
    }
    this.minuteurReprise?.annuler();
    this.minuteurReprise = null;
    for (const a of this.annonces) if (a.texte === ATTENTE_RETOUR) a.minuteur.annuler();
    this.annonces = this.annonces.filter((a) => a.texte !== ATTENTE_RETOUR);
    this.repriseEnAttente = false;
    this.graceJusquA = this.horloge.maintenant() + GRACE_REPRISE_MS;
    entrerPhase(this);
    this.signaler();
  }

  /** Joueurs humains de la table qui ne sont pas (encore) revenus. */
  private humainsManquants(): number {
    return this.s.joueurs.filter((j) => !j.estBot && !j.retire && j.profilValide && !j.connecte).length;
  }

  // ---------- Transactions et envoi ----------

  /** Regroupe les modifications : l’état n’est diffusé qu’à la fin de la transaction la plus externe. */
  transaction<T>(fn: () => T): T {
    this.profondeur++;
    let echec = false;
    try {
      return fn();
    } catch (e) {
      // Une ErreurJeu est un refus attendu (rien n’a changé) ; toute autre exception laisse un état incohérent.
      if (!(e instanceof ErreurJeu)) echec = true;
      throw e;
    } finally {
      this.profondeur--;
      if (this.profondeur === 0) {
        if (echec) this.abandonnerEnvoi();
        else this.flush();
      }
    }
  }

  /**
   * Transaction en échec (exception inattendue) : les événements de la transaction ne sont pas diffusés et l’état
   * n’est pas envoyé. La reprise (`recupererErreurMinuteur`) ou la prochaine transaction réussie diffusera l’état
   * cohérent. Les identifiants des événements jetés ne sont jamais réutilisés (le compteur ne recule pas).
   */
  private abandonnerEnvoi(): void {
    this.fileEvenements = [];
    this.notionLot = null;
    this.deplacementsForces = [];
    this.echangesDifferes = [];
    this.versementGroupe = null;
  }

  signaler(): void {
    this.sale = true;
  }

  private flush(): void {
    // On compare toujours à ce qui a été envoyé : seuls les vrais changements partent sur le réseau.
    this.diffuserEtatSiChange();
    if (this.fileEvenements.length > 0) {
      const evts = this.fileEvenements;
      this.fileEvenements = [];
      const a = this.horloge.reelle();
      this.journaliser(...evts.map((evenement) => ({ a, evenement })));
      this.ecouteur.evenements?.(evts);
    }
    this.sale = false;
    if (this.s.phase === "lobby" && this.lobbyModifie) {
      this.lobbyModifie = false;
      this.snapshot();
    }
  }

  private lobbyModifie = false;

  private diffuserEtatSiChange(): void {
    if (!this.ecouteur.etat && !this.ecouteur.prive) return; // personne n’écoute (outils/equilibre.ts) : rien à construire
    const pub = construireEtatPublic(this);
    const { version: _v, maintenantServeur: _m, ...comparable } = pub;
    const cle = JSON.stringify(comparable);
    if (cle !== this.dernierPublic) {
      this.dernierPublic = cle;
      this.s.version += 1;
      pub.version = this.s.version;
      this.ecouteur.etat?.(pub);
    }
    for (const j of this.s.joueurs) {
      if (j.estBot && !j.confie) continue;
      const prive = construireEtatPrive(this, j);
      const k = JSON.stringify(prive);
      if (this.derniersPrives.get(j.id) !== k) {
        this.derniersPrives.set(j.id, k);
        if (j.confie ? j.confie.connecte : j.connecte) this.ecouteur.prive?.(j.id, prive);
      }
    }
    this.diffuserMiroirSiChange();
  }

  private diffuserMiroirSiChange(): void {
    const miroir = this.telephoneMontre ? construireEtatMiroir(this) : null;
    if (!miroir) return;
    const cle = JSON.stringify(miroir);
    if (cle === this.dernierMiroir) return;
    this.dernierMiroir = cle;
    this.ecouteur.miroir?.(miroir);
  }

  /** La télé montre (ou non) le téléphone du joueur dont c’est le tour. */
  montrerTelephone(affiche: boolean): void {
    this.telephoneMontre = affiche;
    this.dernierMiroir = "";
    this.diffuserMiroirSiChange();
  }

  /** État public courant (pour un client qui arrive ou revient). */
  etatPublic(): EtatPublic {
    return construireEtatPublic(this);
  }

  /** État privé courant d’un joueur (pour sa reconnexion), ou null si le joueur n’existe pas. */
  etatPrive(joueurId: IdJoueur): EtatPrive | null {
    const j = this.trouver(joueurId);
    return j ? construireEtatPrive(this, j) : null;
  }

  /** Force le renvoi de l’état privé à la prochaine diffusion (reconnexion). */
  oublierPrive(joueurId: IdJoueur): void {
    this.derniersPrives.delete(joueurId);
  }

  // ---------- Minuteurs et phases ----------

  /**
   * Minuteur de la phase. Une exception dans le rappel est rattrapée et journalisée : elle ne remonte jamais à
   * `setTimeout` (qui arrêterait le processus, donc toutes les salles). Reprise : voir `recupererErreurMinuteur`.
   */
  planifier(ms: number, fn: () => void): Minuteur {
    const m = this.horloge.apres(ms, () => this.executerMinuteur(fn, "moteur"));
    this.minuteurs.push(m);
    return m;
  }

  /** Minuteur d’un bot : une exception est journalisée, le bot n’agit pas, la partie continue (chrono de la phase). */
  planifierBot(ms: number, fn: () => void): Minuteur {
    const m = this.horloge.apres(ms, () => this.executerMinuteur(fn, "bot"));
    this.minuteursBots.push(m);
    return m;
  }

  private echecsConsecutifsMinuteur = 0;

  private executerMinuteur(fn: () => void, origine: "moteur" | "bot" | "capitaine"): void {
    try {
      this.transaction(fn);
      if (origine === "moteur") this.echecsConsecutifsMinuteur = 0;
    } catch (e) {
      console.error(`[moteur] exception dans un minuteur ${origine} (salle ${this.s.code}, phase ${this.s.phase}) :`, e);
      if (origine === "moteur") this.recupererErreurMinuteur();
    }
  }

  /**
   * Reprise après une exception d’un minuteur du MOTEUR (la transition de phase n’a pas abouti) :
   * - mini-jeu en cours : le tour est annulé par le chemin existant (`erreurMiniJeu`) ;
   * - sinon : retour au point de reprise de la phase (état d’avant son entrée) puis nouvelle entrée dans la phase,
   *   comme après un redémarrage du serveur ;
   * - au bout de 3 échecs consécutifs sans minuteur réussi entre-temps, on abandonne (journal) pour ne pas boucler :
   *   la salle reste en l’état et ses inactivités habituelles la fermeront.
   */
  private recupererErreurMinuteur(): void {
    this.echecsConsecutifsMinuteur++;
    if (this.echecsConsecutifsMinuteur > 3) {
      console.error(`[moteur] reprise abandonnée après 3 échecs (salle ${this.s.code}, phase ${this.s.phase}).`);
      return;
    }
    try {
      this.transaction(() => {
        if (this.s.phase === "mini_jeu" && this.miniJeuEnCours) {
          abandonnerMiniJeu(this, new Error("Exception dans un minuteur du moteur"));
          return;
        }
        if (this.pointReprise === null || this.s.phase === "lobby" || this.s.phase === "podium") return;
        this.reposerEtat(JSON.parse(this.pointReprise) as EtatMoteur);
        entrerPhase(this);
        this.signaler();
      });
    } catch (e) {
      console.error(`[moteur] la reprise a échoué (salle ${this.s.code}, phase ${this.s.phase}) :`, e);
    }
  }

  annulerMinuteurs(): void {
    for (const m of this.minuteurs) m.annuler();
    for (const m of this.minuteursBots) m.annuler();
    this.minuteurs = [];
    this.minuteursBots = [];
    this.minuteurReprise = null;
    this.attenteTele = null;
    oublierPresentation(this);
  }

  /** Passe à la phase donnée : sauvegarde l’état d’avant l’entrée, puis exécute l’entrée. */
  aller(phase: Phase): void {
    this.annulerMinuteurs();
    this.s.phase = phase;
    this.s.sousPhase = null;
    this.s.phaseFinA = null;
    this.s.annonceFaite = false;
    this.s.notionEnCours = null;
    this.notionLot = null;
    if (phase !== "tour_joueur") {
      this.s.etape = null;
      this.s.pasRestants = null;
      this.s.joueurActifId = null;
    }
    this.s.attraction = null;
    this.s.duel = null;
    this.snapshot();
    entrerPhase(this);
    this.signaler();
  }

  /** Fin de la phase minutée : repère pour le web (`phaseFinA`) et minuteur de sortie. */
  minuterPhase(ms: number, fn: () => void): void {
    this.s.phaseFinA = this.horloge.maintenant() + ms;
    this.planifier(ms, fn);
  }

  snapshot(): void {
    this.s.rngEtat = this.rng.lireEtat();
    this.s.maintenantServeur = this.horloge.maintenant();
    if (this.s.phase !== "lobby") this.s.numeroSauvegarde = (this.s.numeroSauvegarde ?? 0) + 1;
    this.pointReprise = JSON.stringify(this.s);
    if (this.s.phase !== "lobby" && this.s.numeroSauvegarde) {
      this.sauvegardes.push({ numero: this.s.numeroSauvegarde, heure: this.horloge.reelle(), etat: this.pointReprise });
      this.sauvegardes = this.sauvegardes.slice(-SAUVEGARDES_GARDEES);
    }
    this.ecouteur.instantane?.(this.s);
  }

  /** Dernier point de reprise cohérent (début de phase, début du tour d’un joueur), sérialisé. */
  private pointReprise: string | null = null;

  /**
   * État à enregistrer à l’arrêt du serveur : le dernier point de reprise (jamais l’état au milieu d’un tour, dont
   * le rejeu serait incohérent). Au lobby et au podium, l’état courant fait foi.
   */
  instantaneArret(): EtatMoteur {
    if (this.pointReprise === null || this.s.phase === "lobby" || this.s.phase === "podium") {
      this.s.rngEtat = this.rng.lireEtat();
      this.s.maintenantServeur = this.horloge.maintenant();
      return JSON.parse(JSON.stringify(this.s)) as EtatMoteur;
    }
    return JSON.parse(this.pointReprise) as EtatMoteur;
  }

  // ---------- Secours (moteur/secours.ts) ----------

  /** Dernières sauvegardes, de la plus ancienne à la plus récente (la dernière est le point de reprise). */
  sauvegardes: Sauvegarde[] = [];
  /** Dernières lignes du journal de la partie, de la plus ancienne à la plus récente. */
  readonly journal: EntreeJournal[] = [];
  /** Phrases à montrer à la télé, chacune avec le minuteur qui la retire (arrêté pendant la pause). */
  annonces: { texte: string; minuteur: Minuteur }[] = [];
  /** Joueurs partis ou revenus pendant la pause : le jeu en tient compte à la reprise. */
  readonly presencesEnAttente = new Set<IdJoueur>();

  get enPause(): boolean {
    return !!this.s.pause;
  }

  journaliser(...entrees: EntreeJournal[]): void {
    this.journal.push(...entrees);
    if (this.journal.length > JOURNAL_GARDE) this.journal.splice(0, this.journal.length - JOURNAL_GARDE);
  }

  /** Pendant la pause, le téléphone d’un joueur ne fait rien avancer. */
  private exigerHorsPause(): void {
    if (this.enPause) throw new ErreurJeu("partie_en_pause", "La partie est en pause. Elle reprend bientôt.");
  }

  /**
   * Change aussi le dernier point de reprise, et l’enregistre : sans cela, une correction ou une pause serait oubliée au
   * premier redémarrage du serveur (l’état au milieu d’un tour n’est jamais enregistré tel quel).
   */
  modifierPointReprise(fn: (etat: EtatMoteur) => void): void {
    if (this.pointReprise === null) return;
    const etat = JSON.parse(this.pointReprise) as EtatMoteur;
    fn(etat);
    this.pointReprise = JSON.stringify(etat);
    const derniere = this.sauvegardes.at(-1);
    if (derniere && derniere.numero === etat.numeroSauvegarde) derniere.etat = this.pointReprise;
    this.ecouteur.instantane?.(etat);
  }

  /** État du dernier point de reprise (copie), ou null. */
  lirePointReprise(): EtatMoteur | null {
    return this.pointReprise === null ? null : (JSON.parse(this.pointReprise) as EtatMoteur);
  }

  /** Après un redémarrage : les sauvegardes plus anciennes gardées en base rejoignent celles de la mémoire. */
  chargerSauvegardes(anciennes: { heure: number; etat: EtatMoteur }[]): void {
    const premiere = this.sauvegardes[0]?.numero ?? Infinity;
    const parNumero = new Map<number, Sauvegarde>();
    for (const { heure, etat } of anciennes) {
      const numero = etat.numeroSauvegarde;
      if (!numero || numero >= premiere || etat.partieId !== this.s.partieId || etat.phase === "lobby") continue;
      parNumero.set(numero, { numero, heure, etat: JSON.stringify(etat) });
    }
    this.sauvegardes = [...[...parNumero.values()].sort((a, b) => a.numero - b.numero), ...this.sauvegardes].slice(-SAUVEGARDES_GARDEES);
  }

  /**
   * Remplace l’état par un plus ancien de la même partie, sans perdre ce qui vit en dehors de lui : téléphones connectés,
   * bots, joueurs arrivés depuis, son de la télé, compteurs qui ne reculent jamais (identifiants d’événements, version).
   * Rien ne se rejoue ici : l’appelant entre dans la phase quand il le décide.
   */
  reposerEtat(ancien: EtatMoteur): void {
    this.annulerMinuteurs();
    this.abandonnerEnvoi();
    try {
      this.miniJeuEnCours?.instance.detruire();
    } catch (e) {
      console.error(`[mini-jeu] erreur dans detruire pendant un retour en arrière (salle ${this.s.code}) :`, e);
    }
    this.miniJeuEnCours = null;

    const vivant = { ...this.s };
    const etat = this.s as unknown as Record<string, unknown>;
    for (const cle of Object.keys(etat)) delete etat[cle];
    Object.assign(etat, ancien);
    const s = this.s;
    s.version = vivant.version;
    s.compteurEvenements = Math.max(vivant.compteurEvenements, s.compteurEvenements);
    s.epoqueEvenements = vivant.epoqueEvenements;
    s.numeroSauvegarde = Math.max(vivant.numeroSauvegarde ?? 0, s.numeroSauvegarde ?? 0);
    s.compteurJoueurs = Math.max(vivant.compteurJoueurs, s.compteurJoueurs);
    s.capitaineId = vivant.capitaineId;
    s.capitaineChoisi = vivant.capitaineChoisi ?? null;
    s.pause = vivant.pause ?? null;
    s.notionsVues = reunirPassages(s.notionsVues, vivant.notionsVues);
    s.presentation = null;
    s.presentationsVues = [...new Set([...(s.presentationsVues ?? []), ...(vivant.presentationsVues ?? [])])];
    s.souvenirs = vivant.souvenirs ?? null; // les souvenirs sont en base : ils ne reculent pas
    if (vivant.sonTele !== undefined) s.sonTele = vivant.sonTele;
    if (vivant.jetonTele !== undefined) s.jetonTele = vivant.jetonTele;
    for (const j of s.joueurs) {
      const v = vivant.joueurs.find((x) => x.id === j.id);
      if (!v) continue;
      j.appareilId = v.appareilId;
      j.estBot = v.estBot;
      j.confie = v.confie ?? null;
      j.connecte = v.connecte;
      j.connecteDepuis = v.connecteDepuis;
      j.deconnecteDepuis = v.deconnecteDepuis ?? null;
      if (v.connecte) j.toursAbsence = 0;
      if (!j.profilValide && v.profilValide) {
        Object.assign(j, { pseudo: v.pseudo, astre: v.astre, couleur: v.couleur, profilValide: true, profilPropose: null });
        j.premierTourJeu = Math.max(j.premierTourJeu, s.tour + 1);
      }
    }
    for (const v of vivant.joueurs) {
      if (s.joueurs.some((j) => j.id === v.id)) continue;
      const j: JoueurEtat = { ...v, blinks: 0, immuniteVol: 0, retire: false, ordreRetrait: null, toursAbsence: 0, stats: nouveauxStats(), tour: nouveauTourJoueur() };
      this.preparerArriveeEnRetard(j);
      s.joueurs.push(j);
    }
  }

  /** Fin de la pause : les départs et les retours notés entre-temps, puis la télé si elle avait tout joué. */
  rattraperPresences(): void {
    const ids = [...this.presencesEnAttente];
    this.presencesEnAttente.clear();
    for (const id of ids) this.presenceRendue(id);
    this.recompterPassages();
    verifierAttenteTele(this);
  }

  /** Votes « Passer » : un départ ou un retour change le nombre de voix qu’il faut. */
  private recompterPassages(): void {
    recompterPresentation(this);
    recompterEntrainement(this);
  }

  /** Un joueur n’est plus dans l’état où le jeu l’avait laissé (pause finie, place rendue par un bot) : tout s’y accorde. */
  presenceRendue(joueurId: IdJoueur): void {
    if (this.enPause) {
      this.presencesEnAttente.add(joueurId);
      return;
    }
    const j = this.trouver(joueurId);
    if (!j) return;
    // Un bot compte comme présent : sans cela, celui qui remplace un absent finirait dernier quoi qu’il joue.
    const parti = this.s.miniJeu?.departs.includes(joueurId) ?? false;
    const present = j.estBot || j.connecte;
    if (!present && !parti) this.notifierMiniJeuDepart(joueurId);
    else if (present && parti) this.notifierMiniJeuRetour(joueurId);
    this.recompterPassages();
    reevaluerFermetures(this, joueurId);
  }

  /** Un joueur part ou revient : les attentes sont recalculées tout de suite, ou à la reprise si la partie est en pause. */
  reevaluer(joueurId: IdJoueur): void {
    if (this.enPause) {
      this.presencesEnAttente.add(joueurId);
      return;
    }
    this.recompterPassages();
    reevaluerFermetures(this, joueurId);
  }

  /** Enregistre le point de reprise à l’arrêt du serveur. */
  snapshotArret(): void {
    this.ecouteur.instantane?.(this.instantaneArret());
  }

  /** Montre une phrase à la télé, par-dessus tout écran, pendant `dureeMs` de temps de jeu (outil de secours). */
  annoncer(texte: string, dureeMs: number): void {
    const annonce = {
      texte,
      minuteur: this.horloge.apres(dureeMs, () =>
        this.transaction(() => {
          this.annonces = this.annonces.filter((a) => a !== annonce);
          this.signaler();
        }),
      ),
    };
    this.annonces.push(annonce);
    for (const trop of this.annonces.splice(0, Math.max(0, this.annonces.length - 3))) trop.minuteur.annuler();
    this.signaler();
  }

  /** Ajoute un événement à diffuser ; renvoie son identifiant (la télé le renvoie dans `tele:fini`). */
  evenement(e: EvenementSansId): string {
    this.s.compteurEvenements += 1;
    const complet = { ...e, id: this.idEvenement(this.s.compteurEvenements), tour: this.s.tour } as Evenement;
    this.fileEvenements.push(complet);
    this.signaler();
    return complet.id;
  }

  /**
   * Identifiant (chaîne opaque pour les clients) du n-ième événement de l’époque en cours : `e<n>` avant toute
   * reprise, `e<époque>-<n>` ensuite. Unique pour toute la vie de la partie, reprises comprises.
   */
  private idEvenement(n: number): string {
    const epoque = this.s.epoqueEvenements ?? 0;
    return epoque === 0 ? `e${n}` : `e${epoque}-${n}`;
  }

  /** Événements créés depuis que le compteur valait `compteur` (encore dans la file : dans la même transaction). */
  evenementsDepuis(compteur: number): Evenement[] {
    const ids = new Set(this.idsDepuis(compteur));
    return this.fileEvenements.filter((e) => ids.has(e.id));
  }

  /** Identifiants des événements créés depuis que le compteur valait `compteur`. */
  idsDepuis(compteur: number): string[] {
    const ids: string[] = [];
    for (let n = compteur + 1; n <= this.s.compteurEvenements; n++) ids.push(this.idEvenement(n));
    return ids;
  }

  // ---------- Télé ----------

  /** Une télé se connecte. */
  teleArrivee(): void {
    this.nbTeles += 1; // aucun changement d’état public : pas de diffusion
    // L’attente en cours passe en mode « attendre la télé » (durée prévue + délai de secours).
    replanifierAttenteTele(this);
    if (this.s.presentation) this.transaction(() => presentationTeleArrivee(this));
  }

  /** Une télé se déconnecte : sans télé, l’attente en cours se contente de la durée prévue. `avecPlateau` : son dernier `telePlateau`. */
  teleDepart(avecPlateau = true): void {
    this.nbTeles = Math.max(0, this.nbTeles - 1);
    if (!avecPlateau) this.nbTelesSansPlateau = Math.max(0, this.nbTelesSansPlateau - 1);
    if (this.nbTeles === 0) this.telephoneMontre = false;
    if (!this.teleRepond) replanifierAttenteTele(this);
  }

  /** Une télé perd son plateau 3D, ou le retrouve (message `tele:plateau`). */
  telePlateau(present: boolean): void {
    this.nbTelesSansPlateau = Math.max(0, this.nbTelesSansPlateau + (present ? -1 : 1));
    replanifierAttenteTele(this);
  }

  /** Une télé regarde, avec ou sans plateau 3D : la page dessine elle-même la roue des mini-jeux. */
  get teleConnectee(): boolean {
    return this.nbTeles > 0;
  }

  /** Une télé joue les animations et dira « fini » : le serveur l’attend. Sinon, il suit la durée prévue. */
  get teleRepond(): boolean {
    return this.nbTeles > this.nbTelesSansPlateau;
  }

  /** La télé a fini de jouer ces événements (message `tele:fini`). */
  teleFini(ids: string[]): void {
    this.transaction(() => recevoirFiniTele(this, ids));
  }

  /** La télé a fini le film de présentation, ou n’a pas pu le lire (message `tele:presentation`). */
  telePresentation(id: string, etat: "finie" | "absente"): void {
    this.transaction(() => recevoirPresentationTele(this, id, etat));
  }

  // ---------- Accès aux joueurs ----------

  trouver(id: IdJoueur): JoueurEtat | undefined {
    return this.s.joueurs.find((j) => j.id === id);
  }

  joueur(id: IdJoueur): JoueurEtat {
    const j = this.trouver(id);
    if (!j) throw new ErreurJeu("joueur_inconnu", "Joueur inconnu.");
    return j;
  }

  /** Un joueur qui participe au tour courant (ni retiré, ni en attente d’entrer en jeu). */
  estActif(j: JoueurEtat): boolean {
    if (j.retire) return false;
    // Un humain qui n’a pas encore validé son profil (arrivant en retard, écarté au lancement) attend d’embarquer.
    if (!j.estBot && !j.profilValide) return false;
    if (this.s.phase === "lobby" || this.s.phase === "introduction" || this.s.phase === "ordre_passage") return true;
    return j.premierTourJeu <= this.s.tour;
  }

  actifs(): JoueurEtat[] {
    return this.s.joueurs.filter((j) => this.estActif(j));
  }

  estVeille(j: JoueurEtat): boolean {
    return !j.estBot && !j.connecte && j.toursAbsence >= 2;
  }

  /** Classement général : Blinks, puis pièces, puis tirage du tour. Les joueurs hors jeu suivent. */
  classement(): JoueurEtat[] {
    const cle = (j: JoueurEtat): number[] => [
      j.retire ? 2 : this.estActif(j) ? 0 : 1,
      -j.blinks,
      -j.pieces,
      this.s.tirage[j.id] ?? 0,
      j.arriveeSeq,
    ];
    return [...this.s.joueurs].sort((a, b) => {
      const ka = cle(a);
      const kb = cle(b);
      for (let i = 0; i < ka.length; i++) {
        const d = (ka[i] as number) - (kb[i] as number);
        if (d !== 0) return d;
      }
      return 0;
    });
  }

  /** Ordre de priorité : du dernier du classement au premier (game-design/01-boucle-de-tour.md). */
  /** Rattrapage autorisé : option du serveur et préréglage « Fête ». */
  get rattrapagePermis(): boolean {
    return this.rattrapageOption && this.s.preset !== "competition";
  }

  /** « Fête » : du dernier au premier du classement. « Compétition » : ordre tiré au sort (tirage unique du tour). */
  calculerOrdrePriorite(): IdJoueur[] {
    const ids = this.classement()
      .filter((j) => this.estActif(j))
      .map((j) => j.id);
    if (this.s.preset === "competition") return ids.sort((a, b) => (this.s.tirage[a] ?? 0) - (this.s.tirage[b] ?? 0) || (a < b ? -1 : 1));
    return ids.reverse();
  }

  joueursEnPriorite(): JoueurEtat[] {
    const ordre = new Map(this.s.ordrePriorite.map((id, i) => [id, i]));
    return this.actifs().sort((a, b) => (ordre.get(a.id) ?? 99) - (ordre.get(b.id) ?? 99));
  }

  categoriesApplicables(): string[] {
    return [...REGISTRE_BONUS.values()].filter((m) => !m.applicable || m.applicable(this.graphe)).map((m) => m.id);
  }

  // ---------- Entrée, sortie, Capitaine ----------

  /** Astres pris par les joueurs à bord ; `proposes` ajoute ceux déjà proposés aux joueurs qui choisissent encore (valeurs par défaut distinctes). */
  private astresPris(sauf?: IdJoueur, proposes = false): Set<Astre> {
    return new Set(this.s.joueurs.filter((j) => j.id !== sauf && (proposes || j.profilValide)).map((j) => j.astre));
  }

  private couleursPrises(sauf?: IdJoueur, proposes = false): Set<Couleur> {
    return new Set(this.s.joueurs.filter((j) => j.id !== sauf && (proposes || j.profilValide)).map((j) => j.couleur));
  }

  /** Un astre et une couleur libres, en préférant le couple par défaut de la planche de la DA. */
  private profilLibre(preference?: { astre?: Astre; couleur?: Couleur }): { astre: Astre; couleur: Couleur } {
    const astresPris = this.astresPris(undefined, true);
    const couleursPrises = this.couleursPrises(undefined, true);
    const astre =
      preference?.astre && !astresPris.has(preference.astre)
        ? preference.astre
        : (ASTRES.find((a) => !astresPris.has(a)) ?? ASTRES[0]);
    let couleur: Couleur | undefined;
    if (preference?.couleur && !couleursPrises.has(preference.couleur)) couleur = preference.couleur;
    else if (!couleursPrises.has(COULEUR_PAR_DEFAUT[astre])) couleur = COULEUR_PAR_DEFAUT[astre];
    else couleur = (Object.keys(COULEURS) as Couleur[]).find((c) => !couleursPrises.has(c));
    return { astre, couleur: couleur ?? COULEUR_PAR_DEFAUT[astre] };
  }

  private nouveauJoueur(appareilId: string | null, estBot: boolean, preference?: { astre?: Astre; couleur?: Couleur }): JoueurEtat {
    const { astre, couleur } = this.profilLibre(preference);
    this.s.compteurJoueurs += 1;
    const n = this.s.compteurJoueurs;
    return {
      id: `j${n}`,
      appareilId,
      pseudo: "",
      astre,
      couleur,
      estBot,
      profilValide: false,
      connecte: true,
      connecteDepuis: estBot ? null : this.horloge.maintenant(),
      deconnecteDepuis: null,
      arriveeSeq: n,
      position: null,
      pieces: this.reglages.pieces_depart,
      blinks: 0,
      inventaire: [],
      tourArrivee: 0,
      premierTourJeu: 1,
      toursAbsence: 0,
      retire: false,
      ordreRetrait: null,
      immuniteVol: 0,
      profilPropose: null,
      stats: nouveauxStats(),
      tour: nouveauTourJoueur(),
    };
  }

  /**
   * Un téléphone entre dans la salle (ou y revient). Si l’appareil a déjà une place, elle lui est rendue.
   * `profilConnu` vient de la base (profil préféré de l’appareil).
   */
  rejoindre(appareilId: string, profilConnu?: { pseudo: string; astre: Astre; couleur: Couleur } | null): ResultatEntree {
    return this.transaction(() => {
      const existant = this.s.joueurs.find((j) => j.appareilId === appareilId);
      if (existant?.confie) {
        // Un bot joue à sa place (outil de secours) : le téléphone se rebranche, le bot garde la main jusqu’à restitution.
        existant.confie.connecte = true;
        this.oublierPrive(existant.id);
        this.relancerReprise();
        this.lobbyModifie = true;
        return { joueurId: existant.id, spectateur: false, nouveau: false };
      }
      if (existant) {
        existant.connecte = true;
        existant.connecteDepuis = this.horloge.maintenant();
        existant.deconnecteDepuis = null;
        existant.toursAbsence = 0;
        this.oublierPrive(existant.id);
        this.verifierCapitaine();
        if (!existant.estBot && !existant.retire) this.relancerReprise();
        if (!this.enPause) this.notifierMiniJeuRetour(existant.id);
        this.lobbyModifie = true;
        this.reevaluer(existant.id);
        return { joueurId: existant.id, spectateur: existant.retire, nouveau: false };
      }
      const enLobby = this.s.phase === "lobby";
      const enJeu = this.s.phase !== "lobby" && this.s.phase !== "podium" && this.s.phase !== "bonus_fin";
      if (!enLobby && !(enJeu && this.s.tour <= 3)) {
        return { joueurId: null, spectateur: true, nouveau: false };
      }
      if (enLobby) this.exigerPlaceLobby();
      else if (this.s.joueurs.length >= JOUEURS_MAX) return { joueurId: null, spectateur: true, nouveau: false };
      const j = this.nouveauJoueur(appareilId, false, profilConnu ?? undefined);
      j.profilPropose = profilConnu ? { pseudo: profilConnu.pseudo, astre: j.astre, couleur: j.couleur } : { pseudo: "", astre: j.astre, couleur: j.couleur };
      if (!enLobby) this.preparerArriveeEnRetard(j);
      this.s.joueurs.push(j);
      // Arrivée pendant le dé d’ordre : il lancera avec les autres une fois son profil validé (`definirProfil`).
      this.verifierCapitaine();
      this.relancerReprise();
      this.lobbyModifie = true;
      this.signaler();
      return { joueurId: j.id, spectateur: false, nouveau: true };
    });
  }

  /**
   * Une place libre dans le lobby, ou un refus. Un téléphone parti avant d’avoir choisi son profil garde la sienne tant
   * qu’elle ne manque à personne (il la retrouve après une coupure). La table pleine, elle revient à celui qui arrive :
   * la télé ne montre pas ce joueur, le Capitaine ne pourrait donc pas le retirer.
   */
  private exigerPlaceLobby(): void {
    if (this.s.joueurs.length < JOUEURS_MAX) return;
    const partis = this.s.joueurs.filter((j) => !j.estBot && !j.connecte && !j.profilValide);
    if (partis.length === 0) throw new ErreurJeu("partie_pleine", `La partie est complète (${JOUEURS_MAX} joueurs).`);
    this.s.joueurs = this.s.joueurs.filter((j) => !partis.includes(j));
    for (const j of partis) this.derniersPrives.delete(j.id);
  }

  /** Arrivée en cours de partie : médiane des pièces, minimum de Blinks, aucun objet, entrée au tour suivant. */
  private preparerArriveeEnRetard(j: JoueurEtat): void {
    const actifs = this.actifs();
    const pieces = actifs.map((a) => a.pieces).sort((a, b) => a - b);
    const milieu = Math.floor(pieces.length / 2);
    j.pieces = pieces.length === 0 ? this.reglages.pieces_depart : pieces.length % 2 === 1 ? (pieces[milieu] as number) : Math.floor(((pieces[milieu - 1] as number) + (pieces[milieu] as number)) / 2);
    j.blinks = actifs.length === 0 ? 0 : Math.min(...actifs.map((a) => a.blinks));
    j.inventaire = [];
    j.tourArrivee = this.s.tour;
    j.premierTourJeu = this.s.tour + 1;
    j.position = this.graphe.ids[0] ?? null;
  }

  deconnecter(joueurId: IdJoueur, volontaire = false): void {
    this.transaction(() => {
      const j = this.trouver(joueurId);
      if (j?.confie) j.confie.connecte = false;
      if (!j || j.estBot) return;
      if (this.s.phase === "lobby" && volontaire) {
        this.s.joueurs = this.s.joueurs.filter((x) => x.id !== joueurId);
        this.derniersPrives.delete(joueurId);
      } else {
        j.connecte = false;
        j.connecteDepuis = null;
        j.deconnecteDepuis = this.horloge.maintenant();
        if (!this.enPause) this.notifierMiniJeuDepart(joueurId);
      }
      this.verifierCapitaine();
      this.lobbyModifie = true;
      this.signaler();
      // Un absent ne doit jamais retenir la phase : on réévalue les fermetures anticipées.
      this.reevaluer(joueurId);
    });
  }

  private notifierMiniJeuDepart(joueurId: IdJoueur): void {
    const mj = this.s.miniJeu;
    if (!mj || !this.miniJeuEnCours || !mj.participants.includes(joueurId)) return;
    if (!mj.departs.includes(joueurId)) mj.departs.push(joueurId);
    try {
      this.miniJeuEnCours.instance.joueurDeconnecte(joueurId);
    } catch (e) {
      // Une erreur du mini-jeu ne doit pas arrêter la partie : journalisée, le jeu continue.
      console.error(`[mini-jeu] erreur dans joueurDeconnecte (salle ${this.s.code}, phase ${this.s.phase}) :`, e);
    }
    // Sous le minimum de joueurs : tour annulé (tout de suite si le retour n’est pas autorisé, sinon à la fin du jeu).
    verifierMinimumMiniJeu(this);
  }

  private notifierMiniJeuRetour(joueurId: IdJoueur): void {
    const mj = this.s.miniJeu;
    const en = this.miniJeuEnCours;
    if (!mj || !en || !mj.participants.includes(joueurId)) return;
    // Retour autorisé avant les résultats (intro, entraînement, jeu) : il redevient un joueur à part entière.
    if (en.module.declaration.retourAutorise && mj.sousPhase !== "resultats") {
      mj.departs = mj.departs.filter((id) => id !== joueurId);
      try {
        en.instance.joueurReconnecte(joueurId);
      } catch (e) {
        console.error(`[mini-jeu] erreur dans joueurReconnecte (salle ${this.s.code}, phase ${this.s.phase}) :`, e);
      }
    }
    // Il retrouve la dernière vue de son téléphone.
    const vue = en.dernieresVues.get(joueurId);
    if (vue !== undefined) this.ecouteur.vueMiniJeu?.({ joueurId }, mj.id, vue);
  }

  /**
   * Capitaine d’origine : celui à qui le rang a été donné (`donnerCapitaine`), sinon le premier arrivé (`arriveeSeq`),
   * parmi les humains encore dans la partie. S’il est déconnecté, le rôle
   * lui reste pendant le délai de grâce (60 s) ; au-delà, il passe au premier arrivé parmi les humains connectés, et
   * revient au Capitaine d’origine dès son retour. Un départ volontaire le retire des humains : passation sans retour.
   */
  verifierCapitaine(): void {
    const maintenant = this.horloge.maintenant();
    const humains = this.s.joueurs
      .filter((j) => !j.estBot && !j.retire && j.profilValide)
      .sort((a, b) => a.arriveeSeq - b.arriveeSeq);
    const connectes = humains.filter((j) => j.connecte);
    const origine = humains.find((j) => j.id === this.s.capitaineChoisi) ?? humains[0];
    this.minuteurCapitaine?.annuler();
    this.minuteurCapitaine = null;
    let nouveau: JoueurEtat | undefined;
    if (connectes.length === 0) {
      // Personne de connecté : la partie continue en automatique ; le rôle sera réattribué au premier retour.
      nouveau = undefined;
    } else if (origine && origine.connecte) {
      nouveau = origine;
    } else {
      const reste = DELAI_GRACE_CAPITAINE_MS - (maintenant - (origine?.deconnecteDepuis ?? 0));
      if (origine && origine.deconnecteDepuis != null && reste > 0) {
        nouveau = origine;
        // Même protection que les minuteurs de phase : une exception est journalisée, jamais remontée à setTimeout.
        this.minuteurCapitaine = this.horloge.apres(reste, () =>
          this.executerMinuteur(() => {
            this.minuteurCapitaine = null;
            this.verifierCapitaine();
            this.lobbyModifie = true;
            this.signaler();
          }, "capitaine"),
        );
      } else {
        nouveau = connectes[0];
      }
    }
    const avant = this.s.capitaineId;
    if (nouveau && avant !== null && nouveau.id !== avant) {
      // « Redevient » : le rôle revient au Capitaine d’origine, qui l’avait gardé jusqu’à la fin du délai de grâce.
      const precedent = this.trouver(avant);
      const suppleant = !!precedent && !precedent.estBot && !precedent.retire && (nouveau.id === this.s.capitaineChoisi || precedent.arriveeSeq > nouveau.arriveeSeq);
      const verbe = origine && nouveau.id === origine.id && suppleant ? "redevient" : "devient";
      this.evenement({ type: "message", texte: `${nouveau.pseudo || "Un joueur"} ${verbe} Capitaine.` });
    }
    this.s.capitaineId = nouveau?.id ?? null;
  }

  /** Le Capitaine donne son rang à un autre joueur. Le choix tient jusqu’à ce que ce joueur quitte la partie ou le donne. */
  donnerCapitaine(capitaineId: IdJoueur, joueurId: IdJoueur): void {
    this.transaction(() => {
      this.exigerCapitaine(capitaineId);
      if (joueurId === capitaineId) throw new ErreurJeu("capitaine_invalide", "Tu es déjà Capitaine.");
      const j = this.joueur(joueurId);
      if (j.estBot) throw new ErreurJeu("capitaine_invalide", "Un bot ne peut pas être Capitaine.");
      if (j.retire || !j.profilValide) throw new ErreurJeu("capitaine_invalide", "Ce joueur n’est pas dans la partie.");
      if (!j.connecte) throw new ErreurJeu("capitaine_invalide", "Ce joueur n’est pas connecté. Choisis quelqu’un d’autre.");
      this.s.capitaineChoisi = j.id;
      this.s.capitaineId = j.id;
      // Au milieu d’un tour, rien d’autre n’enregistre l’état : sans cela, un redémarrage rendrait le rang à l’ancien.
      this.modifierPointReprise((e) => {
        e.capitaineChoisi = j.id;
        e.capitaineId = j.id;
      });
      this.verifierCapitaine();
      const texte = `${j.pseudo} devient Capitaine.`;
      this.evenement({ type: "message", texte });
      this.annoncer(texte, ANNONCE_CAPITAINE_MS);
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  // ---------- Lobby ----------

  private exigerCapitaine(joueurId: IdJoueur): JoueurEtat {
    const j = this.joueur(joueurId);
    if (this.s.capitaineId !== joueurId) throw new ErreurJeu("pas_capitaine", "Seul le Capitaine peut faire ça.");
    return j;
  }

  private exigerLobby(): void {
    if (this.s.phase !== "lobby") throw new ErreurJeu("hors_phase", "La partie a déjà commencé.");
  }

  /** Nombre de participants qui joueraient si la partie démarrait maintenant. */
  participantsPrevus(): JoueurEtat[] {
    return this.s.joueurs.filter((j) => j.profilValide && (j.estBot || j.connecte));
  }

  recalculerReglagesLobby(): void {
    if (this.s.phase !== "lobby") return;
    const n = Math.max(JOUEURS_MIN, this.participantsPrevus().length);
    this.s.toursTotal = plafonnerTours(toursPour(this.s.dureeMinutes, n, this.reglages), process.env["BLINK_TOURS_MAX"]);
  }

  definirProfil(joueurId: IdJoueur, profil: { pseudo: unknown; astre: unknown; couleur: unknown }): void {
    this.transaction(() => {
      const j = this.joueur(joueurId);
      if (this.s.phase !== "lobby" && j.profilValide) throw new ErreurJeu("hors_phase", "Le profil ne peut plus changer en cours de partie.");
      if (j.retire) throw new ErreurJeu("spectateur", "Tu regardes la partie : tu ne peux plus jouer.");
      const pseudo = nettoyerPseudo(profil.pseudo);
      if (pseudo.length === 0) throw new ErreurJeu("profil_invalide", "Choisis un pseudo.");
      if ([...pseudo].length > PSEUDO_MAX) throw new ErreurJeu("profil_invalide", `Ton pseudo doit faire ${PSEUDO_MAX} caractères au plus.`);
      if (typeof profil.astre !== "string" || !(ASTRES as readonly string[]).includes(profil.astre)) throw new ErreurJeu("profil_invalide", "Cet astre n’existe pas.");
      if (typeof profil.couleur !== "string" || !Object.hasOwn(COULEURS, profil.couleur)) throw new ErreurJeu("profil_invalide", "Cette couleur n’existe pas.");
      const astre = profil.astre as Astre;
      const couleur = profil.couleur as Couleur;
      if (this.astresPris(j.id).has(astre)) throw new ErreurJeu("astre_pris", "Cet astre est déjà pris.");
      if (this.couleursPrises(j.id).has(couleur)) throw new ErreurJeu("couleur_prise", "Cette couleur est déjà prise.");
      const embarqueEnJeu = !j.profilValide && this.s.phase !== "lobby";
      j.pseudo = pseudo;
      j.astre = astre;
      j.couleur = couleur;
      j.profilValide = true;
      j.profilPropose = null;
      if (embarqueEnJeu) this.embarquerEnCours(j);
      this.verifierCapitaine();
      if (j.appareilId) this.ecouteur.profil?.(j.appareilId, { pseudo, astre, couleur });
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  /**
   * Un arrivant en retard (ou un joueur écarté au lancement) valide son profil en cours de partie : il entre en jeu au
   * début de la manche suivante (jamais au milieu de la manche en cours), et lance le dé d’ordre si celui-ci est en
   * cours et n’en est pas encore à départager des égalités.
   */
  private embarquerEnCours(j: JoueurEtat): void {
    const s = this.s;
    if (s.phase === "introduction") return; // le dé d’ordre le comptera (premierTourJeu = 1)
    if (s.phase === "ordre_passage") {
      const departage = Object.values(s.ordreJets).some((jets) => jets.length > 1);
      if (!(j.id in s.ordreJets) && s.ordreAttendus.length > 0 && !departage) {
        s.ordreJets[j.id] = [];
        s.ordreAttendus.push(j.id);
      }
      return;
    }
    j.premierTourJeu = Math.max(j.premierTourJeu, s.tour + 1);
  }

  definirDuree(joueurId: IdJoueur, dureeMinutes: unknown): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      this.exigerLobby();
      if (typeof dureeMinutes !== "number" || !(DUREES_MINUTES as readonly number[]).includes(dureeMinutes)) {
        throw new ErreurJeu("duree_invalide", `Choisis ${DUREES_MINUTES.slice(0, -1).join(", ")} ou ${DUREES_MINUTES.at(-1)} minutes.`);
      }
      this.s.dureeMinutes = dureeMinutes as DureeMinutes;
      this.recalculerReglagesLobby();
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  definirPreset(joueurId: IdJoueur, preset: unknown): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      this.exigerLobby();
      if (preset !== "fete" && preset !== "competition") {
        throw new ErreurJeu("preset_invalide", "Choisis « Fête » ou « Compétition ».");
      }
      this.s.preset = preset;
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  /** Son de la télé : le Capitaine le coupe ou le rétablit, dans toutes les phases. */
  definirSonTele(joueurId: IdJoueur, actif: unknown): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      if (typeof actif !== "boolean") throw new ErreurJeu("son_invalide", "Le son de la télé est activé ou coupé.");
      this.s.sonTele = actif;
      this.modifierPointReprise((e) => {
        e.sonTele = actif;
      });
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  /** Introduction de début de partie : le Capitaine l’active ou la désactive, dans le lobby. */
  definirIntroduction(joueurId: IdJoueur, actif: unknown): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      this.exigerLobby();
      if (typeof actif !== "boolean") throw new ErreurJeu("introduction_invalide", "L’introduction est activée ou désactivée.");
      this.s.introductionActive = actif;
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  /**
   * Plateau de la partie : le Capitaine le choisit au lobby. « hasard » tire tout de suite, pour que la télé construise déjà le
   * bon plateau ; le tirage est sauvegardé avec le choix et tient toute la partie. La suivante tire de nouveau (`retourLobby`).
   */
  definirPlateau(joueurId: IdJoueur, choix: unknown): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      this.exigerLobby();
      if (choix !== "hasard" && !estPropose(choix)) throw new ErreurJeu("plateau_invalide", "Choisis un des plateaux proposés, ou « Au hasard ».");
      this.poserPlateau(choix);
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  private poserPlateau(choix: ChoixPlateau): void {
    const graphe = graphePourPlateauId(choix === "hasard" ? this.rng.choisir(PLATEAUX_PROPOSES) : choix);
    if (!graphe) throw new Error(`Plateau proposé mais inconnu : ${choix}`);
    this.grapheActuel = graphe;
    this.s.plateauId = graphe.plateau.id;
    this.s.choixPlateau = choix;
    this.s.caseBlink = graphe.emplacementsBlink[0] ?? this.s.caseBlink;
    this.s.categoriesBlinksFilants = this.categoriesApplicables();
  }

  /** Une partie d’avant le choix du plateau n’en a aucun : de retour au lobby, la suivante part sur le plateau par défaut. */
  private assurerUnChoix(): void {
    if (this.s.choixPlateau === undefined) this.poserPlateau(PLATEAU_PAR_DEFAUT);
  }

  ajouterBot(joueurId: IdJoueur): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      this.exigerLobby();
      this.exigerPlaceLobby();
      const bot = this.nouveauJoueur(null, true);
      const pris = new Set(this.s.joueurs.map((j) => j.pseudo));
      const nom = PSEUDOS_BOTS.find((n) => !pris.has(`Bot ${n}`)) ?? `Bot ${bot.arriveeSeq}`;
      bot.pseudo = `Bot ${nom}`;
      bot.profilValide = true;
      this.s.joueurs.push(bot);
      this.recalculerReglagesLobby();
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  retirerBot(joueurId: IdJoueur): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      this.exigerLobby();
      const derniers = this.s.joueurs.filter((j) => j.estBot);
      const dernier = derniers[derniers.length - 1];
      if (!dernier) throw new ErreurJeu("aucun_bot", "Il n’y a aucun bot à retirer.");
      this.s.joueurs = this.s.joueurs.filter((j) => j.id !== dernier.id);
      this.recalculerReglagesLobby();
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  retirerJoueur(capitaineId: IdJoueur, joueurId: IdJoueur): void {
    this.transaction(() => {
      this.exigerCapitaine(capitaineId);
      this.exigerLobby();
      if (joueurId === capitaineId) {
        throw new ErreurJeu("retrait_capitaine", "Le Capitaine ne peut pas se retirer lui-même.");
      }
      if (!this.s.joueurs.some((j) => j.id === joueurId)) {
        throw new ErreurJeu("joueur_introuvable", "Ce joueur ne fait pas partie de la partie.");
      }
      this.s.joueurs = this.s.joueurs.filter((j) => j.id !== joueurId);
      this.recalculerReglagesLobby();
      this.lobbyModifie = true;
      this.signaler();
    });
  }

  /**
   * Un joueur quitte la partie de lui-même. Dans le lobby, il est retiré (comme par le Capitaine). Ensuite, un bot prend
   * sa place : pseudo, pion, position, pièces, Blinks, objets et rang sont conservés, et le bot joue aussitôt ce que le
   * joueur devait faire (tour, route, Blink, Station, mini-jeu), sans attendre le chrono. Le rôle de Capitaine passe
   * au suivant, sans retour possible. Parti avant d’avoir choisi son profil, il n’a jamais joué : personne ne le remplace.
   */
  quitter(joueurId: IdJoueur): void {
    this.transaction(() => {
      const j = this.joueur(joueurId);
      if (j.estBot && !j.confie) throw new ErreurJeu("joueur_introuvable", "Ce joueur ne fait pas partie de la partie.");
      const jamaisJoue = this.s.phase === "lobby" || !j.profilValide;
      if (jamaisJoue) {
        this.s.joueurs = this.s.joueurs.filter((x) => x.id !== joueurId);
        this.recalculerReglagesLobby();
      } else {
        this.remplacerParUnBot(j);
      }
      this.derniersPrives.delete(joueurId);
      this.verifierCapitaine();
      if (!jamaisJoue) this.noterRemplacement(j);
      this.lobbyModifie = true;
      this.signaler();
      if (!jamaisJoue) {
        this.bots.reprendre(joueurId);
        this.presenceRendue(joueurId);
      }
      // Le joueur devenu bot n’a plus de voix : un film ou un entraînement que les autres veulent passer peut s’arrêter.
      if (!this.enPause) this.recompterPassages();
    });
  }

  /** Un bot prend la place de ce joueur pour le reste de la partie, avec tout ce qu’il a. */
  remplacerParUnBot(j: JoueurEtat): void {
    Object.assign(j, { estBot: true, confie: null, appareilId: null, connecte: true, connecteDepuis: null, deconnecteDepuis: null, toursAbsence: 0 });
  }

  /** Un redémarrage au milieu de la phase ne doit pas ramener celui qui est parti : son téléphone ne reviendra pas. */
  private noterRemplacement(j: JoueurEtat): void {
    const { capitaineId, capitaineChoisi } = this.s;
    this.modifierPointReprise((e) => {
      const x = e.joueurs.find((y) => y.id === j.id);
      if (!x) return;
      this.remplacerParUnBot(x);
      e.capitaineId = capitaineId;
      e.capitaineChoisi = capitaineChoisi;
    });
  }

  /**
   * Vote « Passer » pour le film ou l’entraînement en cours. `cle` désigne l’écran que le joueur avait sous les yeux : un
   * appui arrivé trop tard est ignoré, sans erreur.
   */
  passer(joueurId: IdJoueur, cle: string): void {
    this.exigerHorsPause();
    this.transaction(() => {
      const j = this.joueur(joueurId);
      if (!voterPresentation(this, j, cle)) voterEntrainement(this, j, cle);
    });
  }

  /** Le Capitaine passe l’introduction. */
  introPasser(joueurId: IdJoueur): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      this.exigerHorsPause();
      passerIntroduction(this);
    });
  }

  /** Le Capitaine joue à la place d’un joueur endormi, au bout de 30 s d’attente ; un autre à la place du Capitaine, au bout de 90 s. */
  passerAttente(joueurId: IdJoueur): void {
    this.transaction(() => {
      const j = this.joueur(joueurId);
      this.exigerHorsPause();
      passerAttente(this, j.id);
    });
  }

  lancer(joueurId: IdJoueur): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      this.exigerLobby();
      // Les absents du lobby sont écartés : ils pourront revenir comme arrivants en retard (jusqu’au tour 3).
      // Un joueur qui n’a pas encore appuyé sur « Embarquer » est écarté de la même façon.
      const presents = this.participantsPrevus();
      if (presents.length < JOUEURS_MIN) {
        throw new ErreurJeu("pas_assez_de_joueurs", `Il faut au moins ${JOUEURS_MIN} joueurs (bots compris) pour lancer la partie.`);
      }
      // Les humains connectés qui n’ont pas fini leur profil restent dans la partie comme arrivants en retard : ils
      // embarquent dès que leur profil est validé (au lieu de rester bloqués sur « Joueur inconnu »).
      const enRetard = this.s.joueurs.filter((j) => !j.estBot && j.connecte && !j.profilValide);
      this.s.joueurs = presents;
      const depart = this.graphe.ids[0] ?? "A0";
      for (const j of this.s.joueurs) {
        j.position = depart;
        j.pieces = this.reglages.pieces_depart;
        j.blinks = 0;
        j.inventaire = [];
        j.stats = nouveauxStats();
        j.tourArrivee = 0;
        j.premierTourJeu = 1;
        j.toursAbsence = 0;
        j.immuniteVol = 0;
        j.tour = nouveauTourJoueur();
      }
      this.s.modeTest = this.s.joueurs.some((j) => j.estBot);
      this.s.toursTotal = plafonnerTours(toursPour(this.s.dureeMinutes, this.s.joueurs.length, this.reglages), process.env["BLINK_TOURS_MAX"]);
      this.s.tour = 0;
      const { premierBlink } = this.graphe.plateau;
      this.s.caseBlink = this.graphe.emplacementsBlink.includes(premierBlink) ? premierBlink : this.rng.choisir(this.graphe.emplacementsBlink);
      this.s.pieges = [];
      this.s.fin = null;
      this.s.miniJeu = null;
      this.s.historiqueMiniJeux = [];
      this.s.debutPartieA = this.horloge.maintenant();
      this.s.categoriesBlinksFilants = this.categoriesApplicables();
      this.s.joueurs.forEach((j, i) => (j.arriveeSeq = i + 1));
      this.s.notionsVues = [];
      this.s.notionEnCours = null;
      this.reinitialiserManche();
      this.s.souvenirs = nouvelAlbum();
      for (const j of enRetard) {
        j.stats = nouveauxStats();
        j.tour = nouveauTourJoueur();
        j.toursAbsence = 0;
        j.immuniteVol = 0;
        this.preparerArriveeEnRetard(j);
        j.arriveeSeq = this.s.joueurs.length + 1;
        this.s.joueurs.push(j);
      }
      this.aller(this.s.introductionActive !== false ? "introduction" : "ordre_passage");
    });
  }

  /**
   * Remet à zéro tout ce qui appartient à une manche ou à la fin d’une partie précédente (rattrapage, tirage, offre de
   * la Station, Blink de la manche, ordre de passage, récompenses…). Appelé au lancement et au retour au lobby.
   */
  private reinitialiserManche(): void {
    const s = this.s;
    s.rattrapageActif = false;
    s.enRattrapage = [];
    s.tirage = {};
    s.offreTour = [];
    s.ordrePriorite = [];
    s.station = null;
    s.tournesol = tournesolAuTour(1);
    s.citerne = this.reglages.attractions.citerne.depart;
    s.pousses = [];
    s.attraction = null;
    s.duel = null;
    s.recompenses = null;
    s.evenement = null;
    s.evenementsVus = [];
    s.blinkAchete = false;
    s.blinkEnvole = false;
    s.scenesCeTour = 0;
    s.annonceFaite = false;
    s.termineLe = null;
    s.ordre = [];
    s.indexJoueurActif = -1;
    s.joueurActifId = null;
    s.etape = null;
    s.pasRestants = null;
    s.ordreJets = {};
    s.ordreAttendus = [];
    s.presentation = null;
    s.presentationsVues = [];
    s.souvenirs = null;
    s.pause = null;
    s.numeroSauvegarde = 0;
    this.sauvegardes = [];
    for (const j of s.joueurs) {
      j.retire = false;
      j.ordreRetrait = null;
    }
  }

  rejouer(joueurId: IdJoueur): void {
    this.retourLobby(joueurId);
  }

  /** Retour au lobby depuis le podium : mêmes joueurs et bots, réglages (durée, préréglage, plateau) conservés, nouvel identifiant de partie. */
  retourLobby(joueurId: IdJoueur): void {
    this.transaction(() => {
      this.exigerCapitaine(joueurId);
      if (this.s.phase !== "podium") throw new ErreurJeu("hors_phase", "La partie n’est pas terminée.");
      this.annulerMinuteurs();
      this.s.partieId = randomUUID();
      this.s.joueurs = this.s.joueurs.filter((j) => !j.retire);
      for (const j of this.s.joueurs) {
        j.position = null;
        j.pieces = this.reglages.pieces_depart;
        j.blinks = 0;
        j.inventaire = [];
        j.stats = nouveauxStats();
        j.tour = nouveauTourJoueur();
        j.toursAbsence = 0;
        j.immuniteVol = 0;
        j.tourArrivee = 0;
        j.premierTourJeu = 1;
      }
      this.s.phase = "lobby";
      this.s.sousPhase = null;
      this.s.phaseFinA = null;
      this.s.tour = 0;
      this.s.fin = null;
      this.s.miniJeu = null;
      this.s.station = null;
      this.s.recompenses = null;
      this.s.pieges = [];
      this.s.termineLe = null;
      this.s.ordre = [];
      this.s.indexJoueurActif = -1;
      this.s.joueurActifId = null;
      this.s.etape = null;
      this.s.pasRestants = null;
      this.s.ordreJets = {};
      this.s.ordreAttendus = [];
      this.reinitialiserManche();
      this.assurerUnChoix();
      if (this.s.choixPlateau === "hasard") this.poserPlateau("hasard");
      this.derniersPrives.clear();
      this.recalculerReglagesLobby();
      this.lobbyModifie = true;
      this.snapshot();
      this.signaler();
    });
  }

  // ---------- Actions de jeu ----------

  /** Action d’un joueur (dé, objet, route, Blink, Station…). Lève ErreurJeu si elle est refusée. */
  agir(joueurId: IdJoueur, action: ActionJoueur): void {
    this.exigerHorsPause();
    this.transaction(() => executerAction(this, this.joueur(joueurId), action));
  }

  /** Message d’un téléphone destiné au mini-jeu en cours. */
  envoyerMiniJeu(joueurId: IdJoueur, message: unknown): void {
    this.exigerHorsPause();
    this.transaction(() => messageMiniJeu(this, this.joueur(joueurId), message));
  }

  /** Remonte une erreur vers l’écouteur (utilisé par les bots et la salle). */
  signalerErreur(joueurId: IdJoueur, e: ErreurJeu): void {
    this.ecouteur.erreur?.(joueurId, { code: e.code, message: e.message });
  }

  /** Arrête minuteurs et mini-jeu (fermeture de la salle). */
  arreter(): void {
    this.annulerMinuteurs();
    this.minuteurCapitaine?.annuler();
    this.minuteurCapitaine = null;
    for (const a of this.annonces) a.minuteur.annuler();
    this.annonces = [];
    try {
      this.miniJeuEnCours?.instance.detruire();
    } catch (e) {
      console.error(`[mini-jeu] erreur dans detruire à l’arrêt (salle ${this.s.code}) :`, e);
    }
    this.miniJeuEnCours = null;
  }
}

/**
 * Partie enregistrée avant un changement de plateau (22/12/2026 : les 9 cases suspendues des navettes ont disparu) :
 * tout ce qui désigne une case disparue est replacé sur une case qui existe, pour que la partie reprenne sans erreur.
 */
function replacerSurLePlateau(e: EtatMoteur, graphe: GraphePlateau | null): void {
  if (!graphe) return; // plateau inconnu : le constructeur refuse l’instantané
  for (const j of e.joueurs) {
    if (j.position) j.position = graphe.caseValide(j.position);
    if (j.tour.routeChoisie && !graphe.existe(j.tour.routeChoisie)) j.tour.routeChoisie = null;
    j.tour.routes = (j.tour.routes ?? []).filter((r) => r.chemin.every((c) => graphe.existe(c)));
  }
  for (const piege of e.pieges ?? []) piege.caseId = graphe.caseValide(piege.caseId);
  e.pousses = (e.pousses ?? []).filter((x) => graphe.existe(x.caseId) && ["bleue", "rouge"].includes(graphe.type(x.caseId)));
  if (!graphe.existe(e.caseBlink)) e.caseBlink = graphe.emplacementsBlink[0] ?? e.caseBlink;
}

/**
 * Un instantané de l’ancien moteur simultané n’a ni ordre de passage ni étape : la partie reprend au début du tour
 * qui était en cours, avec un ordre de passage par ordre d’arrivée (documenté dans DECISIONS.md).
 */
function migrerEtatSimultane(e: EtatMoteur): void {
  const ancien = new Set(["annonce", "objets_de", "revelation", "route", "deplacement", "blink", "resolution", "station"]);
  e.ordre ??= [];
  e.indexJoueurActif ??= -1;
  e.annonceFaite ??= false;
  e.joueurActifId ??= null;
  e.etape ??= null;
  e.pasRestants ??= null;
  e.ordreJets ??= {};
  e.ordreAttendus ??= [];
  for (const j of e.joueurs) {
    j.tour.pause ??= null;
    j.tour.evenementsChoix ??= [];
    j.tour.arriveSurBlink ??= false;
  }
  if (ancien.has(e.phase as string)) {
    if (e.ordre.length === 0) e.ordre = e.joueurs.filter((j) => !j.retire).sort((a, b) => a.arriveeSeq - b.arriveeSeq).map((j) => j.id);
    e.tour = Math.max(0, e.tour - 1);
    e.phase = "annonce_tour";
  }
}
