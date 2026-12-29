// Aides de test : parties pilotées par une horloge simulée, sans réseau ni base de données.
import { PASSER_APRES_MS, PLATEAU_ANNEAU_NAVETTES, PLATEAU_POTAGER_SATURNE, type Evenement, type EtatPublic, type EtatPrive, type IdJoueur } from "@blink/shared";
import { jouerDefaut, joueursAttendus } from "../src/moteur/attente-moteur.js";
import { HorlogeSimulee, type Horloge, type Minuteur } from "../src/moteur/horloge.js";
import { NOTIONS } from "../src/moteur/notions.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { Partie, type EcouteurPartie, type OptionsPartie } from "../src/moteur/partie.js";
import { REGLAGES, type Reglages } from "../src/moteur/reglages.js";

export interface Enregistrement {
  etats: EtatPublic[];
  prives: Map<IdJoueur, EtatPrive[]>;
  evenements: Evenement[];
  erreurs: { joueurId: IdJoueur; code: string; message: string }[];
  vues: { cible: string; miniJeuId: string; vue: unknown }[];
}

export function enregistreur(): { ecouteur: EcouteurPartie; rec: Enregistrement } {
  const rec: Enregistrement = { etats: [], prives: new Map(), evenements: [], erreurs: [], vues: [] };
  const ecouteur: EcouteurPartie = {
    etat: (e) => rec.etats.push(e),
    prive: (id, e) => {
      const l = rec.prives.get(id) ?? [];
      l.push(e);
      rec.prives.set(id, l);
    },
    evenements: (l) => rec.evenements.push(...l),
    erreur: (joueurId, e) => rec.erreurs.push({ joueurId, ...e }),
    vueMiniJeu: (cible, miniJeuId, vue) => rec.vues.push({ cible: "tele" in cible ? "tele" : cible.joueurId, miniJeuId, vue }),
  };
  return { ecouteur, rec };
}

export interface Banc {
  partie: Partie;
  horloge: HorlogeSimulee;
  rec: Enregistrement;
  /** Identifiant du Capitaine (premier humain). */
  capitaine: IdJoueur;
}

/**
 * Réglages du jeu sans les événements du plateau (une règle ne dépend pas d’un tirage) ni les paris (le dé part tout de suite),
 * et plateau ouvert en entier dès le premier tour.
 */
export function sansEvenements(r: Reglages = REGLAGES): Reglages {
  return { ...r, evolution: { actif: false }, evenements: { ...r.evenements, actif: false }, paris: { ...r.paris, actif: false } };
}

/** Règles d’aujourd’hui, événements et paris compris, avec tout le plateau ouvert dès le premier tour. */
export function toutOuvert(r: Reglages = REGLAGES): Reglages {
  return { ...structuredClone(r), evolution: { actif: false } };
}

/** Le Blink coûte `prix` pièces, quel que soit le nombre de Blinks déjà achetés. */
export function fixerPrixBlink(banc: Banc, prix: number): void {
  Object.assign(banc.partie, { reglages: { ...banc.partie.reglages, prix_blink_paliers: [prix] } });
}

/** Règles d’avant la Clairière : ni Tournesol, ni Citerne, ni attractions, ni duel, ni Crépuscule. */
export function sansAttractions(r: Reglages = sansEvenements()): Reglages {
  return { ...r, attractions: { ...r.attractions, actif: false } };
}

/** Réglages où un seul événement peut être tiré, au tour voulu, avec des montants au choix. */
export function seulEvenement(id: string, options: { tour?: number; params?: Record<string, number> } = {}): Reglages {
  const r = structuredClone(REGLAGES);
  r.evolution.actif = false;
  r.evenements.premier_tour = options.tour ?? 1;
  r.evenements.tous_les = 99;
  for (const [cle, e] of Object.entries(r.evenements.liste)) e.actif = cle === id;
  Object.assign(r.evenements.liste[id]!, options.params);
  return r;
}

/**
 * Crée une partie en lobby avec `humains` joueurs connectés (profil validé) et `bots` bots. Les événements du plateau
 * sont coupés, sauf si le test donne ses propres réglages (`partie.reglages`).
 */
export function creerBanc(options: { humains?: number; bots?: number; graine?: number; introduction?: boolean; partie?: Partial<OptionsPartie> } = {}): Banc {
  const horloge = new HorlogeSimulee();
  const { ecouteur, rec } = enregistreur();
  const partie = new Partie({
    code: "ABCD",
    horloge,
    graine: options.graine ?? 12345,
    ecouteur,
    plateau: new GraphePlateau(PLATEAU_ANNEAU_NAVETTES),
    reglages: sansEvenements(),
    ...options.partie,
  });
  // Les tests de moteur partent du dé d’ordre : l’introduction est désactivée sauf demande (`introduction: true`).
  partie.s.introductionActive = options.introduction === true;
  let capitaine = "";
  const humains = options.humains ?? 0;
  for (let i = 0; i < humains; i++) {
    const r = partie.rejoindre(`appareil-${i + 1}`);
    if (!r.joueurId) throw new Error("entrée refusée");
    const j = partie.joueur(r.joueurId);
    partie.definirProfil(j.id, { pseudo: `Joueur${i + 1}`, astre: j.astre, couleur: j.couleur });
    if (i === 0) capitaine = j.id;
  }
  if (!capitaine) {
    // Il faut un Capitaine humain pour piloter le lobby.
    const r = partie.rejoindre("appareil-capitaine");
    capitaine = r.joueurId as string;
    const j = partie.joueur(capitaine);
    partie.definirProfil(capitaine, { pseudo: "Capitaine", astre: j.astre, couleur: j.couleur });
  }
  for (let i = 0; i < (options.bots ?? 0); i++) partie.ajouterBot(capitaine);
  return { partie, horloge, rec, capitaine };
}

/**
 * Avance l’horloge par pas jusqu’à ce que `condition` soit vraie (ou lève après `maxMs`). Le plateau n’a plus de délai : un
 * joueur que l’essai ne fait pas jouer est passé au bout de 30 s, comme le ferait le Capitaine.
 */
export function avancerJusqua(banc: Banc, condition: () => boolean, maxMs = 6 * 3600_000, pasMs = 250): void {
  let ecoule = 0;
  while (!condition()) {
    if (ecoule > maxMs) throw new Error(`Condition non atteinte après ${maxMs} ms (phase ${banc.partie.s.phase}, tour ${banc.partie.s.tour})`);
    banc.horloge.avancer(pasMs);
    ecoule += pasMs;
    passerLesEndormis(banc.partie);
  }
}

/** Joue le choix par défaut de ceux que l’on attend depuis 30 s, comme le Capitaine avec « Passer ». */
export function passerLesEndormis(p: Partie): void {
  if (p.enPause || joueursAttendus(p).length === 0) return;
  if (p.horloge.maintenant() - (p.s.attenteDepuis ?? 0) >= PASSER_APRES_MS) p.transaction(() => jouerDefaut(p));
}

export function avancerJusquaPhase(banc: Banc, phase: string, maxMs?: number): void {
  avancerJusqua(banc, () => banc.partie.s.phase === phase, maxMs);
}

/** Tous les joueurs attendus lancent leur dé d’ordre, jusqu’à ce que l’ordre soit fixé (égalités relancées). */
export function jouerOrdrePassage(banc: Banc): void {
  let garde = 0;
  while (banc.partie.s.phase === "ordre_passage") {
    if (garde++ > 200) throw new Error("L’ordre de passage ne se fixe pas.");
    for (const id of [...banc.partie.s.ordreAttendus]) banc.partie.agir(id, { type: "lancer_de" });
    banc.horloge.avancer(4000);
  }
}

/** Avance jusqu’à l’étape donnée (du joueur donné, sinon de n’importe quel joueur actif). */
export function avancerJusquaEtape(banc: Banc, etape: string, joueurId?: string, maxMs?: number): void {
  avancerJusqua(
    banc,
    () => banc.partie.s.phase === "tour_joueur" && banc.partie.s.etape === etape && (joueurId === undefined || banc.partie.s.joueurActifId === joueurId),
    maxMs,
    50,
  );
}

/** Avance jusqu’à la halte du joueur (Station ou attraction) et y entre. */
export function entrerALaHalte(banc: Banc, joueurId = "j1"): void {
  avancerJusquaEtape(banc, "halte", joueurId);
  banc.partie.agir(joueurId, { type: "repondre_halte", entrer: true });
}

/** Avance jusqu’au choix (objets et dé) du joueur donné. */
export function avancerJusquaTour(banc: Banc, joueurId: string): void {
  avancerJusquaEtape(banc, "choix", joueurId);
}

/** Le joueur actif lance son dé avec un total imposé (Dé choisi simulé : on pose la valeur sans consommer d’objet). */
export function lancerDeImpose(banc: Banc, valeur: number): void {
  const id = banc.partie.s.joueurActifId as string;
  banc.partie.joueur(id).tour.modif.deChoisi = valeur;
  banc.partie.agir(id, { type: "lancer_de" });
}

/**
 * Partie lancée à `humains` joueurs (sans bots actifs). L’ordre de passage est tiré puis fixé à j1, j2, j3… ;
 * on s’arrête au début de l’étape « choix » du premier joueur au tour 1.
 */
export function banc3(options: { humains?: number; graine?: number; notions?: boolean; partie?: Partial<OptionsPartie> } = {}): Banc {
  const banc = creerBanc({ humains: options.humains ?? 3, graine: options.graine ?? 99, partie: { botsActifs: false, ...options.partie } });
  banc.partie.lancer(banc.capitaine);
  // Les astuces sont déjà passées deux fois (sauf demande) : les tests de tour ne comptent pas les pauses de lecture.
  if (options.notions !== true) banc.partie.s.notionsVues = Object.keys(NOTIONS).flatMap((n) => [n, n]);
  jouerOrdrePassage(banc);
  banc.partie.s.ordre = banc.partie.s.joueurs.map((j) => j.id);
  avancerJusquaTour(banc, "j1");
  return banc;
}

/**
 * `banc3` sur le Potager de Saturne, Blink rangé loin des essais (P20). Les joueurs partent de D0 : `installer` les place.
 */
export function bancPotager(options: Parameters<typeof banc3>[0] = {}): Banc {
  const banc = banc3({ ...options, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), ...options.partie } });
  banc.partie.s.caseBlink = "P20";
  banc.rec.evenements.length = 0;
  return banc;
}

export function joueurs(banc: Banc) {
  return banc.partie.s.joueurs;
}

/** Place les joueurs : positions, pièces, Blinks, inventaires. */
export function installer(
  banc: Banc,
  reglages: Record<string, { position?: string; pieces?: number; blinks?: number; inventaire?: string[] }>,
): void {
  for (const [id, r] of Object.entries(reglages)) {
    const j = banc.partie.joueur(id);
    if (r.position !== undefined) j.position = r.position;
    if (r.pieces !== undefined) j.pieces = r.pieces;
    if (r.blinks !== undefined) j.blinks = r.blinks;
    if (r.inventaire !== undefined) j.inventaire = r.inventaire as typeof j.inventaire;
  }
}

/** Événements d’un type donné reçus par l’écouteur. */
export function evenementsDe<T extends Evenement["type"]>(banc: Banc, type: T): Extract<Evenement, { type: T }>[] {
  return banc.rec.evenements.filter((e): e is Extract<Evenement, { type: T }> => e.type === type);
}

/** Horloge réelle accélérée (tests d’intégration Colyseus) : `facteur` fois plus vite que le temps réel. */
export class HorlogeAcceleree implements Horloge {
  private readonly depart = Date.now();

  constructor(private readonly facteur: number) {}

  maintenant(): number {
    return this.depart + (Date.now() - this.depart) * this.facteur;
  }

  apres(ms: number, rappel: () => void): Minuteur {
    const id = setTimeout(rappel, Math.max(0, ms) / this.facteur);
    return { annuler: () => clearTimeout(id) };
  }
}
