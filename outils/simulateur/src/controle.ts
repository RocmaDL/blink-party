// Surveille une partie depuis ce que les clients reçoivent (états, événements, refus), et rien d’autre : le même contrôle sert
// par le réseau (index.ts) et dans une partie accélérée (partie-rapide.ts). Il note chaque anomalie avec l’heure et l’état, et
// compte de quoi régler l’équilibre (`resume`).
//
// Les règles vérifiées sont celles de docs/superpowers/specs/2026-12-28-retours-soiree.md. Le contrôle les recalcule à partir du
// code partagé et de reglages.json : un prix ou un palier qui change ne demande rien ici.
import {
  OBJETS,
  PLATEAU_POTAGER,
  RYTHME,
  aMecanique,
  nouveauteActive,
  nouveautesOuvertes,
  objetExiste,
  ouvertureDe,
  palierDuels,
  palierTournesol,
  pariGagnant,
  plateauParId,
  tourNouveaute,
  typeVisible,
  type EtatPrive,
  type EtatPublic,
  type Evenement,
  type IdAttraction,
  type IdCase,
  type IdJoueur,
  type IdMecanique,
  type IdNouveaute,
  type IdObjet,
  type Phase,
  type Plateau,
  type TypeCase,
} from "@blink/shared";
import reglages from "../../../apps/server/src/moteur/reglages.json" with { type: "json" };
import { demandeReponse } from "./cerveau.js";

// ---------- Ce que rend le contrôle ----------

export interface Anomalie {
  type: string;
  detail: string;
  /** Temps écoulé depuis le lancement, « 12:34 ». */
  a: string;
  etat: { phase: string; sousPhase: string | null; etape: string | null; tour: number; joueurActif: string | null; miniJeu: string | null; version: number } | null;
}

export interface MesureMiniJeu {
  numero: number;
  id: string;
  dejaJoue: boolean;
  introMs: number;
  entrainementMs: number;
  jeuMs: number;
  resultatsMs: number;
}

interface PlusMoins {
  gagne: number;
  perdu: number;
}

export interface MesureJoueur {
  pseudo: string;
  bot: boolean;
  /** Place dans l’ordre de passage (1 = joue le premier). */
  passage: number;
  rang: number;
  blinks: number;
  pieces: number;
  achetes: number;
  voles: number;
  perdus: number;
  offerts: number;
  filants: number;
  /** Pièces par cause : « mini-jeux », « paris », « Chaos », « cases »… */
  sources: Record<string, PlusMoins>;
}

export interface Resume {
  joueurs: MesureJoueur[];
  toursTotal: number;
  dureeMinutes: number;
  terminee: boolean;
  dureeMs: number;
  phases: Record<string, number>;
  miniJeux: MesureMiniJeu[];
  /** Durée de chaque tour de table, plateau seul. */
  toursDeTableMs: number[];
  /** Durée de chaque tour de joueur. */
  toursDeJoueurMs: number[];
  astuces: { total: number; parNotion: Record<string, number> };
  nouveautes: Record<string, number>;
  chaos: { total: number; mauvais: number; parEvenement: Record<string, number> };
  evenements: Record<string, number>;
  /** Pièces et Blinks de chacun à la fin de chaque tour de table. */
  parTour: { tour: number; pieces: number[]; blinks: number[] }[];
  paris: Record<"simples" | "avance" | "combines", { nombre: number; gagnes: number; rendus: number; net: number }>;
  /** Décisions attendues : combien, et temps d’attente cumulé. */
  attentes: Record<string, { nombre: number; ms: number }>;
  blinksFilants: string[];
  /** Refus normaux d’un mini-jeu (mot déjà pris…), par jeu. */
  refusMiniJeux: Record<string, number>;
  /** Appuis arrivés trop tard par le réseau : normaux, comptés à part. */
  appuisTardifs: number;
  anomalies: Anomalie[];
}

// ---------- Règles recopiées, faute d’être exportées par le moteur ----------

/** Astuces que l’annonce d’une nouveauté a déjà dites (evolution-moteur.ts). */
const NOTIONS_ANNONCEES: Partial<Record<IdNouveaute, string[]>> = {
  paris: ["paris"],
  navettes: ["navette"],
  boutique: ["station", "objets"],
  chaos: ["chaos"],
  attractions: ["duel"],
  pie: ["duel"],
  final: ["crepuscule"],
};

const SUITES: Record<Phase, Phase[]> = {
  lobby: ["introduction", "ordre_passage"],
  introduction: ["ordre_passage"],
  ordre_passage: ["annonce_tour"],
  annonce_tour: ["tour_joueur", "transition_mini_jeu"],
  tour_joueur: ["transition_mini_jeu"],
  transition_mini_jeu: ["mini_jeu", "recompenses"],
  mini_jeu: ["recompenses"],
  recompenses: ["annonce_tour", "bonus_fin"],
  bonus_fin: ["podium"],
  podium: ["lobby", "introduction", "ordre_passage"],
};

/** En partie. Les Blinks filants, à la fin, passent au-dessus. */
const BLINKS_MAX = 4;
const FILANTS = 3;
const FIGE_MS = 20_000;
/** Avec une télé qui répond, une étape du plateau qui dure autant est partie au délai de secours (`secours_marge`). */
const TELE_IGNOREE_MS = RYTHME.secours_marge * 1000 + 500;
/** Un mini-jeu où personne ne répond change d’écran en deux minutes au plus (le temps d’écrire un mème). */
const MINI_JEU_IMMOBILE_MS = 130_000;
/** Le Capitaine passe au bout de 30 s : une attente plus longue que celle-ci n’est plus un joueur lent. */
const ATTENTE_MAX_MS = 75_000;
/** Refus qu’un appui parti une fraction de seconde trop tard reçoit normalement, par le réseau. */
const REFUS_TARDIFS = new Set(["hors_phase", "pas_ton_tour", "de_deja_lance", "trop_tot"]);

/** Cause d’un mouvement de pièces → grande famille. */
function famille(raison: string): string {
  const r = raison.toLowerCase();
  if (r === "blink") return "Blinks";
  if (/^mini-jeu|^prime de rattrapage|^objet gratuit/.test(r)) return "mini-jeux";
  if (/^case |^petite case|^cadeau/.test(r)) return "cases";
  if (r === "citerne") return "Citerne";
  if (r === "duel") return "duels";
  if (r === "pousse" || r === "serre") return "Pousses";
  if (r === "station") return "Station";
  if (/^(lunette|pie|cueillette|grand tournesol|lot de consolation)$/.test(r)) return "attractions";
  if (/^(main baladeuse|peau de banane)$/.test(r)) return "objets";
  if (/^(panier garni|jour de trêve|floraison|colis perdu|grand arrosage|citrouille géante)$/.test(r)) return "événements";
  return `autre : ${raison}`;
}

/** Type de case que suppose une cause de mouvement : si le pion est ailleurs, une case fermée (ou une autre) a agi. */
const CASE_DE_RAISON: Record<string, TypeCase> = { "petite case": "petite", "case bleue": "bleue", "case rouge": "rouge", "cadeau (inventaire plein)": "cadeau" };

const horodatage = (ms: number): string => `${String(Math.floor(ms / 60_000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

interface Suivi {
  pseudo: string;
  position: IdCase | null;
  /** Bourse attendue : pièces en main et mises d’avance en cours. */
  bourse: number;
  blinks: number;
  dernierChaosMauvais: boolean;
  achetes: number;
  voles: number;
  perdus: number;
  offerts: number;
  sources: Record<string, PlusMoins>;
}

export interface OptionsControle {
  /** Appelé à chaque anomalie, tout de suite. */
  surAnomalie?(a: Anomalie): void;
  /** Vrai par le réseau : un refus « trop tard » n’est pas une anomalie. */
  reseau?: boolean;
  /** Une télé répond « fini » sans traîner : le tour ne doit jamais attendre le délai de secours. */
  teleRapide?: boolean;
}

export class Controle {
  etat: EtatPublic | null = null;
  readonly anomalies: Anomalie[] = [];
  private readonly prives = new Map<IdJoueur, { prive: EtatPrive; depuis: number; demande: string }>();
  private readonly suivis = new Map<IdJoueur, Suivi>();
  private readonly vus = new Set<string>();
  private readonly signales = new Set<string>();
  private debut: number | null = null;
  private fin: number | null = null;
  private maintenant = 0;

  private derniereActivite = 0;
  /** Temps d’affichage annoncé par le dernier lot d’événements (nouveautés, scènes, astuces). */
  private affichage = 0;
  private attente: { cle: string; genre: string; depuis: number } | null = null;
  /** Joueurs coupés, et depuis quand. */
  private readonly coupes = new Map<IdJoueur, number>();

  private caseBlink: IdCase | null = null;
  private achats = 0;
  private de: { joueurId: IdJoueur; face: number; total: number; pas: number; demiTour: boolean } | null = null;
  private objetsDuTour = new Set<string>();
  private derniereFace: { joueurId: IdJoueur; tour: number; face: number } | null = null;
  private passages: IdJoueur[] = [];
  private depuisPhase = 0;
  private depuisSousPhase = 0;
  private depuisTour = 0;
  private depuisJoueur = 0;
  private nbVues = 0;

  private readonly nouveautes: Record<string, number> = {};
  private readonly notions = new Map<string, { dites: number; annoncees: number }>();
  private readonly r: Omit<Resume, "joueurs" | "toursTotal" | "dureeMinutes" | "terminee" | "dureeMs" | "blinksFilants" | "anomalies" | "nouveautes"> = {
    phases: {},
    miniJeux: [],
    toursDeTableMs: [],
    toursDeJoueurMs: [],
    astuces: { total: 0, parNotion: {} },
    chaos: { total: 0, mauvais: 0, parEvenement: {} },
    evenements: {},
    parTour: [],
    paris: { simples: { nombre: 0, gagnes: 0, rendus: 0, net: 0 }, avance: { nombre: 0, gagnes: 0, rendus: 0, net: 0 }, combines: { nombre: 0, gagnes: 0, rendus: 0, net: 0 } },
    attentes: {},
    refusMiniJeux: {},
    appuisTardifs: 0,
  };

  constructor(private readonly options: OptionsControle = {}) {}

  // ---------- Anomalies ----------

  /** `cle` : une même anomalie ne se note qu’une fois. */
  anomalie(type: string, detail: string, cle = `${type}:${detail}`): void {
    if (this.signales.has(cle)) return;
    this.signales.add(cle);
    const e = this.etat;
    const a: Anomalie = {
      type,
      detail,
      a: horodatage(this.debut === null ? 0 : Math.max(0, this.maintenant - this.debut)),
      etat: e && {
        phase: e.phase,
        sousPhase: e.sousPhase,
        etape: e.etape,
        tour: e.tour,
        joueurActif: e.joueurActifId === null ? null : this.nom(e.joueurActifId),
        miniJeu: e.miniJeu?.id ?? null,
        version: e.version,
      },
    };
    this.anomalies.push(a);
    this.options.surAnomalie?.(a);
  }

  private nom(id: IdJoueur): string {
    return this.etat?.joueurs.find((j) => j.id === id)?.pseudo || id;
  }

  // ---------- Règles du moment ----------

  private get plateau(): Plateau {
    return plateauParId(this.etat?.plateau.id) ?? PLATEAU_POTAGER;
  }

  /** Nouveautés qui doivent être ouvertes à ce tour ; undefined : le plateau n’évolue pas. */
  private ouvertes(tour: number): IdNouveaute[] | undefined {
    const e = this.etat;
    return e?.plateau.nouveautes === undefined ? undefined : nouveautesOuvertes(tour, e.reglages.toursTotal, this.plateau);
  }

  private estOuverte(id: IdNouveaute, tour: number): boolean {
    return nouveauteActive(id, this.ouvertes(tour), this.plateau);
  }

  private exigerOuverte(id: IdNouveaute, tour: number, quoi: string): void {
    if (!this.estOuverte(id, tour)) this.anomalie("ferme_mais_actif", `${quoi} au tour ${tour}, alors que « ${id} » n’est pas ouvert`);
  }

  /** Une attraction n’agit que si le plateau a sa case, et que son palier est ouvert. */
  private exigerAttraction(id: IdAttraction, tour: number, quoi: string): void {
    const type = id === "pie" ? "vol_blink" : id;
    if (!this.plateau.cases.some((c) => c.type === type)) this.anomalie("mecanique_absente", `${quoi}, sur « ${this.plateau.id} »`);
    const palier = ouvertureDe(type, this.plateau);
    if (palier) this.exigerOuverte(palier, tour, quoi);
  }

  /** Un objet que ce plateau ne connaît pas (Clé de navette sans navettes, Graine sans Pousses) n’a rien à faire dans la partie. */
  private exigerObjet(objet: IdObjet, ou: string): void {
    if (!objetExiste(objet, this.plateau)) this.anomalie("mecanique_absente", `« ${objet} » ${ou}, sur « ${this.plateau.id} »`);
  }

  /** Une mécanique absente du plateau ne se voit nulle part. */
  private exigerMecanique(id: IdMecanique, quoi: string): void {
    if (!aMecanique(this.plateau, id)) this.anomalie("mecanique_absente", `${quoi}, sur « ${this.plateau.id} »`);
  }

  private typeCase(id: IdCase | null, tour: number): TypeCase | null {
    const c = this.plateau.cases.find((x) => x.id === id);
    return c ? typeVisible(c.type, this.ouvertes(tour), this.plateau) : null;
  }

  private prixPlein(): number {
    const paliers = reglages.prix_blink_paliers;
    return paliers[Math.min(this.achats, paliers.length - 1)] ?? 0;
  }

  private remise(): number {
    const e = this.etat?.evenement;
    return e?.id === "blink_brade" && e.etape === "actif" ? (e.valeur ?? 0) : 0;
  }

  // ---------- État public ----------

  recevoirEtat(e: EtatPublic, maintenant: number): void {
    this.maintenant = maintenant;
    const avant = this.etat;
    if (avant && e.version <= avant.version) return; // chaque client reçoit le même état
    this.derniereActivite = maintenant;
    this.etat = e;
    if (this.debut === null && e.phase !== "lobby") {
      this.debut = this.depuisPhase = maintenant;
      this.caseBlink = null;
    }
    for (const j of e.joueurs) {
      if (j.connecte) this.coupes.delete(j.id);
      else if (!this.coupes.has(j.id)) this.coupes.set(j.id, maintenant);
    }
    this.suivrePhase(avant, e);
    this.verifierEtat(e);
    this.suivreAttente(e);
  }

  private suivrePhase(avant: EtatPublic | null, e: EtatPublic): void {
    const t = this.maintenant;
    const dansLeJeu = (x: EtatPublic): boolean => x.phase !== "lobby" && x.phase !== "podium";
    if (avant && avant.phase !== e.phase) {
      if (dansLeJeu(avant)) this.r.phases[avant.phase] = (this.r.phases[avant.phase] ?? 0) + t - this.depuisPhase;
      this.depuisPhase = t;
      if (!SUITES[avant.phase]?.includes(e.phase)) this.anomalie("phase_incoherente", `${avant.phase} suivie de ${e.phase}`);
      if (e.phase === "transition_mini_jeu" || avant.phase === "recompenses") this.finDeTour(avant, e);
      if (e.phase === "podium") {
        this.fin = t;
        this.verifierFin(e);
      }
    }
    if (e.phase === "annonce_tour" && avant?.phase !== "annonce_tour") {
      this.depuisTour = t;
      this.passages = [];
      if (e.tour !== (avant?.tour ?? 0) + 1) this.anomalie("tour_incoherent", `tour ${avant?.tour ?? 0} suivi du tour ${e.tour}`);
      if (e.tour > e.reglages.toursTotal) this.anomalie("tour_incoherent", `tour ${e.tour} sur ${e.reglages.toursTotal}`);
      for (const j of e.joueurs) this.suivre(j.id, e);
      this.caseBlink ??= e.plateau.caseBlink;
    } else if (avant && avant.tour !== e.tour && e.phase !== "annonce_tour") this.anomalie("tour_incoherent", `le tour passe de ${avant.tour} à ${e.tour} pendant ${e.phase}`);

    // Un tour de joueur : de l’annonce à la fin.
    const actif = e.phase === "tour_joueur" ? e.joueurActifId : null;
    const actifAvant = avant?.phase === "tour_joueur" ? avant.joueurActifId : null;
    const recommence = actif !== null && actif === actifAvant && e.etape === "annonce" && avant?.etape !== "annonce";
    if (actif !== actifAvant || recommence) {
      if (actifAvant) this.r.toursDeJoueurMs.push(t - this.depuisJoueur);
      if (actif) {
        this.depuisJoueur = t;
        if (this.passages.at(-1) !== actif) this.passages.push(actif);
        this.objetsDuTour.clear();
      }
    }

    // Mini-jeu : durée de chaque sous-phase.
    const mj = e.phase === "mini_jeu" ? e.miniJeu : null;
    const mjAvant = avant?.phase === "mini_jeu" ? avant.miniJeu : null;
    if (mj?.numero !== mjAvant?.numero || mj?.sousPhase !== mjAvant?.sousPhase) {
      const mesure = mjAvant && this.r.miniJeux.at(-1);
      if (mesure) mesure[`${mjAvant.sousPhase}Ms`] += t - this.depuisSousPhase;
      this.depuisSousPhase = t;
      if (mj && mj.numero !== mjAvant?.numero) {
        const dejaJoue = this.r.miniJeux.some((x) => x.id === mj.id);
        if (this.r.miniJeux.at(-1)?.id === mj.id) this.anomalie("mini_jeu_repete", `${mj.id} deux fois de suite`);
        this.r.miniJeux.push({ numero: mj.numero, id: mj.id, dejaJoue, introMs: 0, entrainementMs: 0, jeuMs: 0, resultatsMs: 0 });
      }
      const mesureNouvelle = this.r.miniJeux.at(-1);
      if (mj?.sousPhase === "entrainement" && mesureNouvelle?.dejaJoue) this.anomalie("entrainement_repete", `entraînement de ${mj.id}, déjà joué dans la partie`);
    }
  }

  private finDeTour(avant: EtatPublic, e: EtatPublic): void {
    if (e.phase === "transition_mini_jeu") {
      this.r.toursDeTableMs.push(this.maintenant - this.depuisTour);
      const attendus = avant.ordre.filter((id) => !avant.joueurs.find((j) => j.id === id)?.effets.some((x) => x === "retire" || x === "arrive_au_prochain_tour"));
      if (this.passages.join() !== attendus.join()) this.anomalie("ordre_de_passage", `ont joué au tour ${e.tour} : ${this.passages.join(", ")} ; attendus : ${attendus.join(", ")}`);
      return;
    }
    this.r.parTour.push({ tour: avant.tour, pieces: avant.joueurs.map((j) => j.pieces), blinks: avant.joueurs.map((j) => j.blinks) });
  }

  private verifierEtat(e: EtatPublic): void {
    const enJeu = e.phase !== "lobby" && e.phase !== "introduction" && e.phase !== "ordre_passage";
    const blinksMax = e.phase === "bonus_fin" || e.phase === "podium" ? BLINKS_MAX + FILANTS : BLINKS_MAX;
    for (const j of e.joueurs) {
      if (j.pieces < 0 || !Number.isInteger(j.pieces)) this.anomalie("pieces_negatives", `${j.pseudo} a ${j.pieces} pièces`);
      if (j.blinks < 0 || j.blinks > blinksMax) this.anomalie("blinks_incoherents", `${j.pseudo} a ${j.blinks} Blinks`);
      if (j.nbObjets < 0 || j.nbObjets > reglages.inventaire_max) this.anomalie("objets_incoherents", `${j.pseudo} a ${j.nbObjets} objets`);
      // Là où la Serre est ouverte dès le premier tour, une Graine arrive avant la boutique.
      if (j.nbObjets > 0 && this.plateau.ouvreCases.serre !== undefined) this.exigerOuverte("boutique", e.tour, `${j.pseudo} a un objet`);
      if (enJeu && !this.plateau.cases.some((c) => c.id === j.position)) this.anomalie("case_incoherente", `${j.pseudo} est sur « ${j.position} »`);
      const prix = Math.max(1, this.prixPlein() - this.remise());
      if (enJeu && j.prixBlink !== undefined && j.prixBlink !== e.plateau.prixBlink - this.remise() && j.prixBlink !== prix) this.anomalie("prix_blink", `prix de ${j.pseudo} : ${j.prixBlink}, prix de la table : ${e.plateau.prixBlink}, remise ${this.remise()}`);
    }
    if (enJeu && !this.plateau.emplacementsBlink.includes(e.plateau.caseBlink)) this.anomalie("blink_mal_place", `Blink sur ${e.plateau.caseBlink}`);
    if (e.plateau.tournesol) this.exigerMecanique("tournesol", "Tournesol dans l’état public");
    if (e.plateau.citerne !== undefined) this.exigerMecanique("citerne", "Citerne dans l’état public");
    if (e.plateau.pousses || e.plateau.peage !== undefined) this.exigerMecanique("pousses", "Pousses dans l’état public");
    if (e.plateau.navettesOuvertes?.length) this.exigerMecanique("navettes", "navettes ouvertes dans l’état public");
    for (const o of e.station?.offres ?? []) this.exigerObjet(o.objet, "en vente");
    const { citerne } = e.plateau;
    if (citerne !== undefined && (citerne < 0 || citerne > reglages.attractions.citerne.max)) this.anomalie("citerne_incoherente", `${citerne} pièces dans la Citerne`);

    // Une étape et ce qu’elle montre vont ensemble.
    const tour = e.phase === "tour_joueur";
    if (tour !== (e.joueurActifId !== null) || tour !== (e.etape !== null)) this.anomalie("phase_incoherente", `phase ${e.phase}, étape ${e.etape}, joueur actif ${e.joueurActifId}`);
    if ((e.sousPhase !== null) !== (e.phase === "mini_jeu")) this.anomalie("phase_incoherente", `sous-phase ${e.sousPhase} pendant ${e.phase}`);
    if (!!e.halte !== (e.etape === "halte")) this.anomalie("phase_incoherente", `halte ${e.halte ? "proposée" : "absente"} à l’étape ${e.etape}`);
    if (e.blinkPropose && e.etape !== "blink") this.anomalie("phase_incoherente", `Blink proposé à l’étape ${e.etape}`);
    if (e.attente && e.phaseFinA !== null) this.anomalie("delai_sur_decision", `phaseFinA pendant qu’on attend ${e.attente.joueurs.map((id) => this.nom(id)).join(", ")}`, `delai:${e.phase}:${e.etape}`);
    if (enJeu) {
      for (let i = 1; i < e.classement.length; i++) {
        const [a, b] = [e.classement[i - 1], e.classement[i]].map((id) => e.joueurs.find((j) => j.id === id));
        if (e.phase === "bonus_fin" || !a || !b || a.effets.includes("arrive_au_prochain_tour")) continue; // le classement final est déjà connu, les Blinks arrivent un par un
        if (a.blinks < b.blinks || (a.blinks === b.blinks && a.pieces < b.pieces)) this.anomalie("classement_faux", `${a.pseudo} (${a.blinks} B, ${a.pieces} p) devant ${b.pseudo} (${b.blinks} B, ${b.pieces} p)`);
      }
    }

    // Le plateau évolue : la bonne liste, et rien de fermé à l’écran.
    const attendues = this.ouvertes(e.tour);
    if (attendues && e.plateau.nouveautes?.join() !== attendues.join()) this.anomalie("nouveautes_fausses", `ouvertes : ${e.plateau.nouveautes?.join()} ; attendues au tour ${e.tour} : ${attendues.join()}`);
    if (e.attraction) this.exigerAttraction(e.attraction.id, e.tour, "attraction montrée");
    if (e.duel) this.exigerOuverte(palierDuels(this.plateau), e.tour, "duel montré");
    if (e.station || e.halte?.lieu === "boutique") this.exigerOuverte("boutique", e.tour, "Station montrée");
    if (e.evenement) this.exigerOuverte("chaos", e.tour, `événement « ${e.evenement.id} »`);
    if (e.plateau.crepuscule) this.exigerOuverte("final", e.tour, "Crépuscule");
  }

  private suivreAttente(e: EtatPublic): void {
    const cle = e.attente ? `${e.attente.depuis}` : null;
    if (cle === (this.attente?.cle ?? null)) return;
    if (this.attente) {
      const m = (this.r.attentes[this.attente.genre] ??= { nombre: 0, ms: 0 });
      m.nombre += 1;
      m.ms += this.maintenant - this.attente.depuis;
    }
    this.attente = cle === null ? null : { cle, genre: e.etape ?? e.phase, depuis: this.maintenant };
  }

  // ---------- État privé ----------

  recevoirPrive(p: EtatPrive, maintenant: number): void {
    this.maintenant = maintenant;
    const demande = JSON.stringify(p.actionAttendue);
    const avant = this.prives.get(p.joueurId);
    this.prives.set(p.joueurId, { prive: p, demande, depuis: avant?.demande === demande ? avant.depuis : maintenant });
    const e = this.etat;
    if (!e) return;
    if (p.inventaire.length > reglages.inventaire_max || p.inventaire.some((o) => !OBJETS.includes(o))) this.anomalie("objets_incoherents", `${this.nom(p.joueurId)} a en main : ${p.inventaire.join(", ")}`);
    const a = p.actionAttendue;
    if (a?.type === "route" && a.choix.some((c) => c.prix)) this.exigerOuverte(palierTournesol(this.plateau), e.tour, "Tournesol à payer sur une route");
    for (const o of p.inventaire) this.exigerObjet(o, `en main (${this.nom(p.joueurId)})`);
    if (p.pari || p.parisAvance) this.exigerOuverte("paris", e.tour, `paris sur le téléphone de ${this.nom(p.joueurId)}`);
    if (p.parisAvance && e.joueurActifId === p.joueurId) this.anomalie("paris_a_son_tour", `${this.nom(p.joueurId)} voit l’onglet Paris pendant son tour`);
    const res = p.pari?.resultat;
    const face = this.derniereFace;
    if (res && !res.rendu && face && p.pari?.surJoueurId === face.joueurId && res.gagne !== pariGagnant(res.choix, face.face)) {
      this.anomalie("pari_faux", `« ${res.choix} » ${res.gagne ? "gagné" : "perdu"} par ${this.nom(p.joueurId)} sur un ${face.face}`);
    }
  }

  // ---------- Événements ----------

  recevoirEvenements(lot: readonly Evenement[], maintenant: number): void {
    this.maintenant = maintenant;
    const neufs = lot.filter((e) => !this.vus.has(e.id));
    if (neufs.length === 0) return;
    this.derniereActivite = maintenant;
    this.affichage = 0;
    let chaos = false;
    for (const e of neufs) {
      this.vus.add(e.id);
      if (e.type === "chaos") chaos = true;
      if ("dureeMs" in e) this.affichage += e.dureeMs;
      if (e.type === "chaos") this.affichage += 7000;
      this.lire(e, chaos);
    }
  }

  /** Une vue de mini-jeu, ou un message de mini-jeu : la partie bouge. */
  activiteMiniJeu(maintenant: number): void {
    this.maintenant = maintenant;
    this.derniereActivite = maintenant;
    this.nbVues += 1;
  }

  private suivre(id: IdJoueur, e: EtatPublic | null = this.etat): Suivi {
    let s = this.suivis.get(id);
    if (!s) {
      const j = e?.joueurs.find((x) => x.id === id);
      s = { pseudo: j?.pseudo ?? id, position: j?.position ?? null, bourse: j?.pieces ?? 0, blinks: j?.blinks ?? 0, dernierChaosMauvais: false, achetes: 0, voles: 0, perdus: 0, offerts: 0, sources: {} };
      this.suivis.set(id, s);
    }
    return s;
  }

  private compterPieces(id: IdJoueur, cause: string, delta: number): void {
    const s = this.suivre(id);
    s.bourse += delta;
    const source = (s.sources[cause] ??= { gagne: 0, perdu: 0 });
    if (delta > 0) source.gagne += delta;
    else source.perdu -= delta;
  }

  private lire(e: Evenement, apresChaos: boolean): void {
    switch (e.type) {
      case "nouveaute": {
        const n = (this.nouveautes[e.nouveaute] = (this.nouveautes[e.nouveaute] ?? 0) + 1);
        if (n > 1) this.anomalie("nouveaute_repetee", `« ${e.nouveaute} » annoncée ${n} fois`);
        const attendu = tourNouveaute(e.nouveaute, this.etat?.reglages.toursTotal ?? 0, this.plateau);
        if (e.tour !== attendu) this.anomalie("nouveautes_fausses", `« ${e.nouveaute} » annoncée au tour ${e.tour}, attendue au tour ${attendu}`);
        for (const notion of NOTIONS_ANNONCEES[e.nouveaute] ?? []) this.notion(notion).annoncees += 1;
        break;
      }
      case "notion": {
        const n = this.notion(e.notion);
        n.dites += 1;
        this.r.astuces.total += 1;
        this.r.astuces.parNotion[e.notion] = (this.r.astuces.parNotion[e.notion] ?? 0) + 1;
        const passage = n.dites + n.annoncees;
        if (passage > 2) this.anomalie("astuce_repetee", `« ${e.notion} » dite ${passage} fois (annonce de la nouveauté comprise)`);
        if (e.premiere !== (passage === 1)) this.anomalie("astuce_mal_dite", `« ${e.notion} » : ${e.premiere ? "phrase entière" : "rappel"} au passage ${passage}`);
        break;
      }
      case "tour_joueur":
        this.de = null;
        break;
      case "objet_utilise":
        if (e.objet !== "graine") this.exigerOuverte("boutique", e.tour, `objet « ${e.objet} » joué`);
        this.exigerObjet(e.objet, "joué");
        this.objetsDuTour.add(e.objet);
        this.compterEvenement(`objet ${e.objet}`);
        break;
      case "de":
        this.lireDe(e);
        break;
      case "pas":
        this.lirePas(e);
        break;
      case "deplacement": {
        const s = this.suivre(e.joueurId);
        if (e.chemin[0] !== s.position) this.anomalie("case_incoherente", `${s.pseudo} part de ${e.chemin[0]}, il était en ${s.position}`);
        s.position = e.chemin.at(-1) ?? s.position;
        break;
      }
      case "pieces": {
        const attendu = CASE_DE_RAISON[e.raison];
        const ici = this.typeCase(this.suivre(e.joueurId).position, e.tour);
        if (attendu && ici !== attendu) this.anomalie("case_fermee_active", `« ${e.raison} » pour ${this.nom(e.joueurId)}, dont la case ${this.suivre(e.joueurId).position} est « ${ici} »`);
        this.compterPieces(e.joueurId, apresChaos && e.raison !== "floraison" ? "Chaos" : famille(e.raison), e.delta);
        break;
      }
      case "paris":
        this.exigerOuverte("paris", e.tour, "paris réglés");
        for (const x of e.resultats) {
          const p = this.r.paris.simples;
          p.nombre += 1;
          p.net += x.delta;
          if (x.delta > 0) p.gagnes += 1;
          this.compterPieces(x.joueurId, "paris", x.delta);
        }
        break;
      case "pari_avance": {
        this.exigerOuverte("paris", e.tour, "pari d’avance réglé");
        const p = this.r.paris[e.combine ? "combines" : "avance"];
        p.nombre += 1;
        p.net += e.delta;
        if (e.gagne) p.gagnes += 1;
        if (e.rendu) p.rendus += 1;
        this.compterPieces(e.joueurId, "paris", e.delta);
        break;
      }
      case "blink_achete": {
        const prix = Math.max(1, this.prixPlein() - this.remise());
        // L’événement « Blink en promotion » peut finir dans le même envoi : le prix plein est alors accepté aussi.
        if (e.prix !== prix && e.prix !== this.prixPlein()) this.anomalie("prix_blink", `${this.nom(e.joueurId)} paie ${e.prix}, le ${this.achats + 1}e Blink de la partie en vaut ${prix}`);
        this.achats += 1;
        const s = this.suivre(e.joueurId);
        s.blinks += 1;
        s.achetes += 1;
        break;
      }
      case "blink_vole": {
        const [voleur, victime] = [this.suivre(e.voleurId), this.suivre(e.victimeId)];
        voleur.blinks += 1;
        voleur.voles += 1;
        victime.blinks -= 1;
        victime.perdus += 1;
        break;
      }
      case "blink_deplace":
        if (this.caseBlink !== null && e.de !== this.caseBlink) this.anomalie("blink_mal_place", `le Blink part de ${e.de}, il était en ${this.caseBlink}`);
        if (!this.plateau.emplacementsBlink.includes(e.vers)) this.anomalie("blink_mal_place", `le Blink va en ${e.vers}, qui n’est pas un de ses emplacements`);
        this.caseBlink = e.vers;
        break;
      case "objet_gagne": {
        if (e.source === "serre") this.exigerAttraction("serre", e.tour, "objet reçu (serre)");
        else this.exigerOuverte(({ station: "boutique", cadeau: "boutique", mini_jeu: "boutique", chaos: "chaos", evenement: "chaos" } as const)[e.source], e.tour, `objet reçu (${e.source})`);
        this.compterEvenement(`objet reçu, ${e.source}`);
        break;
      }
      case "chaos":
        this.lireChaos(e);
        break;
      case "scene":
        if (e.nom !== "evenement") break;
        this.exigerOuverte("chaos", e.tour, "événement du plateau");
        if (e.donnees?.["temps"] === "annonce") this.compterEvenement(`événement ${String(e.donnees["id"])}`);
        break;
      case "tournesol":
        this.exigerMecanique("tournesol", "le Tournesol tourne");
        if (e.joueurId) {
          this.exigerOuverte(palierTournesol(this.plateau), e.tour, "Tournesol payé");
          this.compterEvenement("Tournesol payé");
        }
        break;
      case "attraction":
        this.exigerAttraction(e.attraction, e.tour, `attraction « ${e.attraction} »`);
        this.compterEvenement(`attraction ${e.attraction}`);
        break;
      case "duel":
        this.exigerOuverte(palierDuels(this.plateau), e.tour, "duel");
        this.compterEvenement("duel");
        break;
      case "duel_resultat": {
        const [a, b] = [e.valeurs[e.attaquantId] ?? 0, e.valeurs[e.defenseurId] ?? 0];
        const attendu = a === b ? null : a > b ? e.attaquantId : e.defenseurId;
        if (e.gagnantId !== attendu) this.anomalie("duel_faux", `${a} contre ${b}, gagnant annoncé : ${e.gagnantId}`);
        break;
      }
      case "crepuscule":
        this.exigerOuverte("final", e.tour, "Crépuscule");
        break;
      case "peage":
      case "citerne_videe":
      case "pousse":
        this.compterEvenement(e.type === "pousse" ? `pousse ${e.temps}` : e.type);
        if (e.type === "citerne_videe") this.exigerMecanique("citerne", "Citerne vidée");
        else {
          this.exigerMecanique("pousses", e.type);
          this.exigerAttraction("serre", e.tour, e.type);
        }
        break;
      case "citerne":
        this.exigerMecanique("citerne", "des pièces coulent dans la Citerne");
        break;
      case "ordre_passage":
      case "rattrapage":
      case "cueillette":
      case "pie":
      case "message":
        break;
      default:
        this.anomalie("evenement_inconnu", `événement inconnu du simulateur : ${(e as { type: string }).type}`);
    }
  }

  private compterEvenement(cle: string): void {
    this.r.evenements[cle] = (this.r.evenements[cle] ?? 0) + 1;
  }

  private notion(id: string): { dites: number; annoncees: number } {
    let n = this.notions.get(id);
    if (!n) this.notions.set(id, (n = { dites: 0, annoncees: 0 }));
    return n;
  }

  private lireDe(e: Extract<Evenement, { type: "de" }>): void {
    const somme = e.valeurs.reduce((a, b) => a + b, 0);
    if (e.valeurs.some((v) => v < 1 || v > reglages.des.faces)) this.anomalie("de_faux", `dé de ${this.nom(e.joueurId)} : ${e.valeurs.join(" + ")}`);
    // Une Ancre ou un boulet divise le total par deux, arrondi au supérieur.
    if (e.total !== somme && e.total !== Math.max(1, Math.ceil(somme / 2))) this.anomalie("de_faux", `${e.valeurs.join(" + ")} annoncé ${e.total}`);
    this.de = { joueurId: e.joueurId, face: e.valeurs[0] ?? 0, total: e.total, pas: 0, demiTour: this.objetsDuTour.has("demi_tour") };
    this.derniereFace = { joueurId: e.joueurId, tour: e.tour, face: e.valeurs[0] ?? 0 };
  }

  private lirePas(e: Extract<Evenement, { type: "pas" }>): void {
    const s = this.suivre(e.joueurId);
    if (e.de !== s.position) this.anomalie("case_incoherente", `${s.pseudo} saute de ${e.de}, il était en ${s.position}`);
    s.position = e.vers;
    const { liens } = this.plateau;
    const avant = liens.find((l) => l.de === e.de && l.vers === e.vers);
    const arriere = this.de?.demiTour ? liens.find((l) => l.de === e.vers && l.vers === e.de) : undefined;
    if (!avant && !arriere) this.anomalie("case_incoherente", `${s.pseudo} saute de ${e.de} à ${e.vers}, sans chemin entre les deux`);
    if (avant?.navette !== undefined && !this.de?.demiTour) {
      this.exigerMecanique("navettes", "navette empruntée");
      this.exigerOuverte("navettes", e.tour, "navette empruntée");
    }
    const de = this.de;
    if (!de || de.joueurId !== e.joueurId) return this.anomalie("deplacement_faux", `${s.pseudo} avance sans avoir lancé son dé`);
    de.pas += 1;
    if (de.pas + e.restants !== de.total) this.anomalie("deplacement_faux", `${s.pseudo} : ${de.pas} pas faits et ${e.restants} restants pour un dé de ${de.total}`);
  }

  private lireChaos(e: Extract<Evenement, { type: "chaos" }>): void {
    this.exigerOuverte("chaos", e.tour, "case Chaos");
    const s = this.suivre(e.joueurId);
    const ici = this.typeCase(s.position, e.tour);
    if (ici !== "chaos") this.anomalie("case_fermee_active", `Chaos pour ${s.pseudo}, dont la case ${s.position} est « ${ici} »`);
    const c = this.r.chaos;
    c.total += 1;
    c.parEvenement[e.evenementChaos] = (c.parEvenement[e.evenementChaos] ?? 0) + 1;
    const regle = reglages.chaos.find((x) => x.id === e.evenementChaos);
    if (!regle) this.anomalie("chaos_inconnu", `événement Chaos « ${e.evenementChaos} » absent des réglages`);
    if (e.bon === undefined || (regle && regle.bon !== e.bon)) this.anomalie("chaos_mal_signe", `« ${e.evenementChaos} » annoncé ${e.bon === undefined ? "sans signe" : e.bon ? "bon" : "mauvais"}`);
    if (e.bon === false) c.mauvais += 1;
    if (e.bon === false && s.dernierChaosMauvais) this.anomalie("chaos_deux_mauvais", `deux mauvais tirages de suite pour ${s.pseudo} (« ${e.evenementChaos} »)`);
    s.dernierChaosMauvais = e.bon === false;
    if (e.evenementChaos === "blink_cadeau") {
      s.blinks += 1;
      s.offerts += 1;
    } else if (e.evenementChaos === "blink_perdu") {
      s.blinks -= 1;
      s.perdus += 1;
    }
  }

  // ---------- Refus, pannes ----------

  /** Refus reçu par un joueur. `envoi` : son dernier message. */
  recevoirErreur(joueurId: IdJoueur, erreur: { code: string; message: string }, envoi: { type: string; message: unknown } | null, maintenant: number): void {
    this.maintenant = maintenant;
    if (erreur.code === "mini_jeu" && envoi?.type === "miniJeu") {
      const id = this.etat?.miniJeu?.id ?? "?";
      this.r.refusMiniJeux[id] = (this.r.refusMiniJeux[id] ?? 0) + 1;
      return;
    }
    if (this.options.reseau && REFUS_TARDIFS.has(erreur.code)) {
      this.r.appuisTardifs += 1;
      return;
    }
    this.anomalie("refus", `${this.nom(joueurId)} : ${erreur.code}, « ${erreur.message} », après ${envoi ? `${envoi.type} ${JSON.stringify(envoi.message).slice(0, 200)}` : "rien"}`);
  }

  demandeInconnue(joueurId: IdJoueur, texte: string): void {
    this.anomalie("demande_inconnue", `${this.nom(joueurId)} : ${texte.slice(0, 300)}`);
  }

  sansEffet(joueurId: IdJoueur, demande: string, reponse: string): void {
    this.anomalie("reponse_sans_effet", `${this.nom(joueurId)} : « ${demande} » toujours ouverte après ${reponse.slice(0, 200)}`, `sans_effet:${joueurId}:${this.etat?.version}`);
  }

  panneMiniJeu(joueurId: IdJoueur, id: string, erreur: unknown): void {
    this.anomalie("bot_en_panne", `${id}, ${this.nom(joueurId)} : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
  }

  // ---------- Contrôles réguliers ----------

  /** À appeler souvent, entre deux envois du serveur : ce qui dure trop, et les comptes. */
  battement(maintenant: number): void {
    this.maintenant = maintenant;
    const e = this.etat;
    if (!e || this.debut === null || e.phase === "lobby" || e.phase === "podium" || e.pause) return;
    this.verifierImmobile(e);
    this.verifierDemandes(e);
    this.verifierComptes(e);
  }

  private verifierImmobile(e: EtatPublic): void {
    const t = this.maintenant;
    const calme = t - this.derniereActivite;
    if (e.presentation && t - e.presentation.finA > 5000) this.anomalie("fige", `le film « ${e.presentation.id} » dure encore après sa fin de secours`, `fige:${e.version}`);
    if (e.phaseFinA !== null && t - e.phaseFinA > 5000) this.anomalie("fige", `l’échéance de la phase est passée depuis ${Math.round((t - e.phaseFinA) / 1000)} s`, `fige:${e.version}`);
    if (!e.attente && !e.presentation && e.phaseFinA === null && calme > FIGE_MS + this.affichage) {
      this.anomalie("fige", `rien ne bouge depuis ${Math.round(calme / 1000)} s et personne n’est attendu`, `fige:${e.version}`);
    }
    if (this.options.teleRapide && e.phase === "tour_joueur" && !e.attente && calme > TELE_IGNOREE_MS + this.affichage) {
      this.anomalie("tele_ignoree", `étape « ${e.etape} » : la télé a répondu « fini », le serveur attend quand même le délai de secours`, `tele:${e.version}`);
    }
    if (e.phase === "mini_jeu" && (e.sousPhase === "jeu" || e.sousPhase === "entrainement") && calme > MINI_JEU_IMMOBILE_MS) {
      this.anomalie("mini_jeu_immobile", `${e.miniJeu?.id} : aucun écran ne change depuis ${Math.round(calme / 1000)} s`, `immobile:${e.version}:${this.nbVues}`);
    }
  }

  private verifierDemandes(e: EtatPublic): void {
    const t = this.maintenant;
    if (e.attente) {
      const depuis = t - (this.attente?.depuis ?? t);
      for (const id of e.attente.joueurs) {
        const j = e.joueurs.find((x) => x.id === id);
        const prive = this.prives.get(id);
        if (!j) this.anomalie("attente_impossible", `on attend ${id}, absent de la table`);
        else if (j.estBot || !j.connecte) {
          const absent = j.estBot ? depuis : Math.min(depuis, t - (this.coupes.get(id) ?? t));
          if (absent > (j.estBot ? 25_000 : 6000)) this.anomalie("attente_impossible", `${j.pseudo} (${j.estBot ? "bot" : "déconnecté"}) est attendu depuis ${Math.round(absent / 1000)} s`, `absent:${id}:${e.attente.depuis}`);
        } else if (prive && depuis > 3000 && !demandeReponse(prive.prive.actionAttendue)) {
          this.anomalie("attente_sans_demande", `on attend ${j.pseudo}, son téléphone montre « ${prive.prive.actionAttendue?.type ?? "rien"} »`, `sans_demande:${id}:${e.attente.depuis}`);
        }
      }
      if (depuis > ATTENTE_MAX_MS) this.anomalie("attente_trop_longue", `${e.attente.joueurs.map((id) => this.nom(id)).join(", ")} : ${Math.round(depuis / 1000)} s`, `longue:${e.attente.depuis}`);
    }
    for (const [id, { prive, depuis }] of this.prives) {
      if (t - depuis < 5000 || !demandeReponse(prive.actionAttendue) || e.attente?.joueurs.includes(id)) continue;
      if (!e.joueurs.find((j) => j.id === id)?.connecte) continue;
      this.anomalie("demande_sans_attente", `${this.nom(id)} voit « ${prive.actionAttendue?.type} », le serveur ne l’attend pas`, `sans_attente:${id}:${depuis}`);
    }
  }

  /** Mises d’avance en cours d’un joueur ; null quand son téléphone ne les montre pas (son tour, un mini-jeu, une coupure). */
  private mises(e: EtatPublic, id: IdJoueur): number | null {
    const j = e.joueurs.find((x) => x.id === id);
    if (j?.estBot || !this.estOuverte("paris", e.tour)) return 0;
    if (!j?.connecte) return null;
    const tickets = this.prives.get(id)?.prive.parisAvance?.tickets;
    return tickets ? tickets.reduce((n, x) => n + x.mise, 0) : null;
  }

  private verifierComptes(e: EtatPublic): void {
    if (e.phase === "introduction" || e.phase === "ordre_passage") return;
    for (const j of e.joueurs) {
      const s = this.suivre(j.id);
      if (j.position !== s.position && !j.effets.includes("arrive_au_prochain_tour")) this.anomalie("case_incoherente", `${j.pseudo} est en ${j.position}, les événements l’ont mené en ${s.position}`, `position:${j.id}:${e.tour}`);
      s.position = j.position;
      if (e.phase !== "bonus_fin" && j.blinks !== s.blinks) {
        this.anomalie("blinks_incoherents", `${j.pseudo} a ${j.blinks} Blinks, les événements en comptent ${s.blinks}`);
        s.blinks = j.blinks;
      }
      const mises = this.mises(e, j.id);
      if (mises !== null && j.pieces + mises !== s.bourse) {
        this.anomalie("pieces_inexpliquees", `${j.pseudo} a ${j.pieces} pièces et ${mises} misées ; les événements en comptent ${s.bourse}`);
        s.bourse = j.pieces + mises;
      }
    }
    if (this.caseBlink !== null && e.plateau.caseBlink !== this.caseBlink) {
      this.anomalie("blink_mal_place", `le Blink est en ${e.plateau.caseBlink}, les événements l’ont mis en ${this.caseBlink}`);
      this.caseBlink = e.plateau.caseBlink;
    }
    if (e.plateau.prixBlink !== this.prixPlein()) this.anomalie("prix_blink", `prix affiché ${e.plateau.prixBlink}, attendu ${this.prixPlein()} après ${this.achats} achats`);
    for (const [id, { prive }] of this.prives) {
      const j = e.joueurs.find((x) => x.id === id);
      if (j?.connecte && prive.inventaire.length !== j.nbObjets) this.anomalie("objets_incoherents", `${j.pseudo} : ${j.nbObjets} objets annoncés, ${prive.inventaire.length} sur son téléphone`, `inventaire:${id}:${e.version}`);
    }
  }

  // ---------- Fin de partie ----------

  private verifierFin(e: EtatPublic): void {
    const fin = e.fin;
    if (!fin) return this.anomalie("fin_absente", "podium sans classement final");
    if (fin.blinksFilants.length !== FILANTS) this.anomalie("blinks_filants", `${fin.blinksFilants.length} Blinks filants au lieu de ${FILANTS} (${fin.blinksFilants.map((b) => b.categorie).join(", ")})`);
    if (new Set(fin.blinksFilants.map((b) => b.categorie)).size !== fin.blinksFilants.length) this.anomalie("blinks_filants", "deux fois la même catégorie");
    const gagnes = new Map<IdJoueur, number>();
    for (const b of fin.blinksFilants) for (const id of b.gagnants) gagnes.set(id, (gagnes.get(id) ?? 0) + 1);
    if (fin.classement.length !== e.joueurs.length) this.anomalie("classement_final", `${fin.classement.length} joueurs classés sur ${e.joueurs.length}`);
    fin.classement.forEach((c, i) => {
      const j = e.joueurs.find((x) => x.id === c.joueurId);
      const s = this.suivre(c.joueurId);
      if (c.rang !== i + 1) this.anomalie("classement_final", `rang ${c.rang} à la place ${i + 1}`);
      if (!j || j.blinks !== c.blinks || j.pieces !== c.pieces) this.anomalie("classement_final", `${this.nom(c.joueurId)} : ${c.blinks} B et ${c.pieces} p au classement, ${j?.blinks} B et ${j?.pieces} p à la table`);
      const attendus = s.blinks + (gagnes.get(c.joueurId) ?? 0);
      if (c.blinks !== attendus) this.anomalie("classement_final", `${this.nom(c.joueurId)} : ${c.blinks} Blinks, ${attendus} comptés`);
      if (c.pieces !== s.bourse) this.anomalie("classement_final", `${this.nom(c.joueurId)} : ${c.pieces} pièces, ${s.bourse} comptées (aucune mise ne reste en cours à la fin)`);
      const avant = fin.classement[i - 1];
      if (avant && (avant.blinks < c.blinks || (avant.blinks === c.blinks && avant.pieces < c.pieces))) this.anomalie("classement_final", `${this.nom(avant.joueurId)} devant ${this.nom(c.joueurId)} à tort`);
    });
    if (this.ouvertes(e.tour)) {
      const manquantes = nouveautesOuvertes(e.reglages.toursTotal, e.reglages.toursTotal, this.plateau).filter((id) => !this.nouveautes[id]);
      if (manquantes.length > 0) this.anomalie("nouveautes_fausses", `jamais annoncées : ${manquantes.join(", ")}`);
    }
  }

  get finie(): boolean {
    return this.fin !== null;
  }

  resume(): Resume {
    const e = this.etat;
    const fin = e?.fin ?? null;
    const filants = new Map<IdJoueur, number>();
    for (const b of fin?.blinksFilants ?? []) for (const id of b.gagnants) filants.set(id, (filants.get(id) ?? 0) + 1);
    return {
      joueurs: (e?.joueurs ?? []).map((j): MesureJoueur => {
        const s = this.suivre(j.id);
        const { achetes, voles, perdus, offerts, sources } = s;
        return {
          pseudo: j.pseudo,
          bot: j.estBot,
          passage: (e?.ordre.indexOf(j.id) ?? -1) + 1,
          rang: j.rang,
          blinks: j.blinks,
          pieces: j.pieces,
          achetes,
          voles,
          perdus,
          offerts,
          filants: filants.get(j.id) ?? 0,
          sources,
        };
      }),
      toursTotal: e?.reglages.toursTotal ?? 0,
      dureeMinutes: e?.reglages.dureeMinutes ?? 0,
      terminee: this.fin !== null,
      dureeMs: this.debut === null ? 0 : (this.fin ?? this.maintenant) - this.debut,
      nouveautes: this.nouveautes,
      blinksFilants: (fin?.blinksFilants ?? []).map((b) => b.categorie),
      anomalies: this.anomalies,
      ...this.r,
    };
  }
}
