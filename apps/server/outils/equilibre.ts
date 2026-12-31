// Équilibre du plateau, mesuré sur le VRAI moteur : des parties entières jouées par les bots du jeu, avec une horloge
// simulée et sans télé. Remplace game-design/simulation/simuler.py, qui rejouait les règles à part.
//
//   npx tsx outils/equilibre.ts                                   300 parties de 90 min à 3, 4, 6 et 8 joueurs
//   npx tsx outils/equilibre.ts --parties 50 --joueurs 4,8 --duree 60
//   npx tsx outils/equilibre.ts --sans-attractions                mêmes parties, attractions coupées
//   npx tsx outils/equilibre.ts --plateau potager                 un plateau connu (sans l’option : les 78 cases)
//   npx tsx outils/equilibre.ts --plateau essai.json              une autre carte (JSON de packages/shared)
//   npx tsx outils/equilibre.ts --regler attractions.lunette.prix=15,attractions.pie.vol=3
//   npx tsx outils/equilibre.ts --graine 501                      d’autres parties : une graine par partie, à partir de celle-là
//
// Les mini-jeux sont joués par leurs bots, avec leurs vraies durées. Un bot répond en 1 à 5 secondes : une vraie table met
// plus longtemps à choisir, les durées sont donc des minimums. Ces bots ne parient pas.
//
// « ± » : marge à 95 %, calculée partie par partie (les joueurs d’une même partie ne sont pas indépendants).
import { fork } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PLATEAU_POTAGER_SATURNE, plateauParId, type Evenement, type IdCase, type IdJoueur, type Plateau } from "@blink/shared";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { REGLAGES, type Reglages } from "../src/moteur/reglages.js";
import { preparerConfier } from "../src/moteur/secours.js";

export interface Consigne {
  joueurs: number;
  parties: number;
  premiereGraine: number;
  duree: number;
  sansAttractions: boolean;
  plateau: string | null;
  regler: string[];
}

/** Une partie, en nombres : tout s’additionne d’une partie à l’autre, sauf les listes. */
export interface Mesures {
  parties: number;
  toursDeTable: number;
  toursDeJoueur: number;
  /** Tours de joueur où… */
  avec: Record<string, number>;
  /** Combien de fois dans la partie. */
  fois: Record<string, number>;
  /** Sommes de pièces, ou de millisecondes. */
  sommes: Record<string, number>;
  blinks: number[];
  /** Avant les Blinks filants. */
  avantBonus: number[];
  /** Tour du premier Blink acheté de la partie (0 : aucun). */
  premierAchat: number[];
  pieces: number[];
  ecartBlinks: number[];
  ecartPieces: number[];
  dureesTour: number[];
  dureesTable: number[];
  dureesMiniJeu: number[];
  // Les listes qui suivent rangent les joueurs partie par partie, dans l’ordre de passage.
  /** Tours complets du plateau (vide si l’on ne connaît pas sa couture). */
  boucles: number[];
  /** Tour de table du premier tour complet (0 : aucun). */
  tourBoucle: number[];
  /** Tour complet obtenu sans échange de places ni téléportation avant (1 ou 0). */
  bouclesSeul: number[];
  graines: number[];
  navettes: number[];
  /** 1 pour le vainqueur, 0 pour les autres. */
  victoires: number[];
}

const LISTES = [
  "blinks", "avantBonus", "premierAchat", "pieces", "ecartBlinks", "ecartPieces", "dureesTour", "dureesTable", "dureesMiniJeu",
  "boucles", "tourBoucle", "bouclesSeul", "graines", "navettes", "victoires",
] as const;

const vides = (): Mesures => ({
  parties: 0, toursDeTable: 0, toursDeJoueur: 0, avec: {}, fois: {}, sommes: {},
  blinks: [], avantBonus: [], premierAchat: [], pieces: [], ecartBlinks: [], ecartPieces: [], dureesTour: [], dureesTable: [], dureesMiniJeu: [],
  boucles: [], tourBoucle: [], bouclesSeul: [], graines: [], navettes: [], victoires: [],
});

const compter = (table: Record<string, number>, cle: string, n = 1): void => {
  table[cle] = (table[cle] ?? 0) + n;
};

function fusionner(a: Mesures, b: Mesures): void {
  for (const cle of ["parties", "toursDeTable", "toursDeJoueur"] as const) a[cle] += b[cle];
  for (const cle of ["avec", "fois", "sommes"] as const) for (const [k, v] of Object.entries(b[cle])) compter(a[cle], k, v);
  for (const cle of LISTES) a[cle].push(...b[cle]);
}

// ---------- Tours complets ----------

/**
 * Les pas qui passent de la fin de la boucle à son début : la couture, à pied (P21 → P00) ou en vol. L’ancien plateau a aussi
 * une route qui contourne P00.
 */
const COUTURES: Record<string, readonly string[]> = {
  potager: ["P21>P00"],
  "port-brume": ["P21>P00", "P18>P04"],
  "potager-saturne": ["P39>P00", "CV2>B1a", "P23>P04"],
};

/**
 * Compte les tours complets d’un joueur. Repasser la couture à reculons (Demi-tour, Chaos « Recul ») défait le tour : il faut la
 * franchir de nouveau. Un renvoi au départ fait repartir de zéro, sans reprendre les tours déjà faits. Un échange de places ou
 * une téléportation ne franchit rien, mais peut rapprocher de la couture : `aide` le retient.
 */
export class CompteTours {
  /** Tours complets, au mieux. */
  tours = 0;
  aide = false;
  private solde = 0;

  constructor(private readonly graphe: GraphePlateau) {}

  private franchir(de: IdCase, vers: IdCase): void {
    const coutures = COUTURES[this.graphe.plateau.id] ?? [];
    if (coutures.includes(`${de}>${vers}`)) this.solde += 1;
    else if (coutures.includes(`${vers}>${de}`)) this.solde -= 1;
    this.tours = Math.max(this.tours, this.solde);
  }

  pas(de: IdCase, vers: IdCase): void {
    this.franchir(de, vers);
  }

  /** Déplacement sans marcher. `recul` : il a remonté le chemin case par case (Chaos « Recul »). */
  deplacement(de: IdCase, vers: IdCase, recul: boolean): void {
    if (this.graphe.type(vers) === "depart") this.solde = this.tours;
    else if (!recul) this.aide = true;
    else for (let c = de; c !== vers; ) {
      const precedente = this.graphe.reculerSurAnneau(c, 1);
      if (precedente === c) break;
      this.franchir(c, precedente);
      c = precedente;
    }
  }
}

// ---------- Une partie ----------

export function reglagesDe(c: Consigne): Reglages {
  const r = structuredClone(REGLAGES);
  if (c.sansAttractions) r.attractions.actif = false;
  for (const regle of c.regler) {
    const [chemin, valeur] = regle.split("=");
    const cles = (chemin ?? "").split(".");
    const derniere = cles.pop() ?? "";
    const parent = cles.reduce<Record<string, unknown>>((o, k) => o[k] as Record<string, unknown>, r as unknown as Record<string, unknown>);
    if (!parent || typeof parent[derniere] === "undefined") throw new Error(`Réglage inconnu : ${chemin}`);
    parent[derniere] = JSON.parse(valeur ?? "");
  }
  return r;
}

/** Ce qui compte comme une rencontre : le pion ne fait pas qu’avancer. */
const RENCONTRES = ["station", "attraction", "blink", "peage", "duel", "citerne", "tournesol"];

/** Une partie entière. `temoin` reçoit aussi ses événements (essais). */
export function jouer(c: Consigne, graine: number, graphe: GraphePlateau, reglages: Reglages, temoin?: (e: Evenement) => void): Mesures {
  const m = vides();
  const horloge = new HorlogeSimulee();
  /** Ce qui est arrivé pendant le tour du joueur actif. */
  let tour = new Set<string>();
  const noter = (cle: string): void => {
    tour.add(cle);
    compter(m.fois, cle);
  };
  let premierAchat = 0;
  let premierAvant: IdJoueur | undefined;
  const parJoueur = new Map<IdJoueur, { compte: CompteTours; tourBoucle: number; seul: boolean; graines: number; navettes: number }>();
  const suivi = (id: IdJoueur) => {
    const s = parJoueur.get(id) ?? { compte: new CompteTours(graphe), tourBoucle: 0, seul: false, graines: 0, navettes: 0 };
    parJoueur.set(id, s);
    return s;
  };
  /** Joueur que le Chaos « Recul » va faire reculer : son prochain déplacement est une marche arrière. */
  let recule: IdJoueur | null = null;
  const lire = (e: Evenement): void => {
    temoin?.(e);
    switch (e.type) {
      case "pas": {
        const s = suivi(e.joueurId);
        if (graphe.navetteDuPas(e.de, e.vers) !== null) s.navettes += 1;
        s.compte.pas(e.de, e.vers);
        if (s.compte.tours > 0 && s.tourBoucle === 0) {
          s.tourBoucle = p.s.tour;
          s.seul = !s.compte.aide;
        }
        break;
      }
      case "deplacement":
        suivi(e.joueurId).compte.deplacement(e.chemin[0] as IdCase, e.chemin.at(-1) as IdCase, recule === e.joueurId);
        if (recule === e.joueurId) recule = null;
        break;
      case "chaos":
        noter("chaos");
        recule = e.evenementChaos === "recul" ? e.joueurId : null;
        break;
      case "objet_gagne":
        if (e.source === "cadeau") noter("cadeau");
        break;
      case "attraction":
        noter("attraction");
        noter(e.attraction);
        break;
      case "notion":
        if (e.premiere) compter(m.fois, `notion, tour ${Math.min(4, p.s.tour)}`);
        break;
      case "blink_achete":
        noter("blink");
        if (premierAchat === 0) premierAchat = p.s.tour;
        compter(m.sommes, "prix du Blink", e.prix);
        break;
      case "blink_deplace": {
        // La règle : jamais à moins de `distance_min` cases devant un joueur. Sur une petite boucle, la place peut manquer.
        const ecart = Math.min(...p.actifs().flatMap((j) => (j.position ? [graphe.distance(j.position, e.vers)] : [])));
        compter(m.fois, "blink posé");
        if (ecart < reglages.blink.distance_min) compter(m.fois, "blink posé trop près");
        break;
      }
      case "blink_vole":
        noter("blink volé");
        break;
      case "peage":
        noter("peage");
        break;
      case "duel":
        noter("duel");
        break;
      case "citerne_videe":
        noter("citerne");
        compter(m.sommes, "citerne vidée", e.montant);
        break;
      case "tournesol":
        if (e.joueurId) noter("tournesol");
        break;
      case "cueillette":
        if (e.temps === "fin") compter(m.fois, e.bonne ? "panier gardé" : "panier perdu");
        break;
      case "pousse":
        compter(m.fois, `pousse ${e.temps}`);
        if (e.temps === "plantee") suivi(e.joueurId).graines += 1;
        break;
      case "objet_utilise":
        noter("objet");
        break;
      case "pieces":
        if (e.delta < 0 && e.raison === "Lunette") compter(m.fois, "blink déplacé");
        compter(m.sommes, `${e.delta > 0 ? "+" : "-"} ${e.raison.toLowerCase()}`, e.delta);
        break;
    }
  };
  const p = new Partie({ code: "ABCD", horloge, graine, plateau: graphe, reglages, ecouteur: { evenements: (l) => l.forEach(lire) } });
  const capitaine = p.rejoindre("appareil-1").joueurId as IdJoueur;
  const moi = p.joueur(capitaine);
  p.definirProfil(capitaine, { pseudo: "Capitaine", astre: moi.astre, couleur: moi.couleur });
  for (let i = 1; i < c.joueurs; i++) p.ajouterBot(capitaine);
  p.definirDuree(capitaine, c.duree);
  p.s.introductionActive = false;
  p.lancer(capitaine);
  preparerConfier(p, capitaine).appliquer(); // un bot joue aussi pour le Capitaine

  const debut = horloge.maintenant();
  let phase = p.s.phase;
  let actif: IdJoueur | null = null;
  let depuisTour = 0;
  let depuisTable = 0;
  let depuisMiniJeu = 0;
  let garde = 0;
  const finirTour = (): void => {
    if (!actif) return;
    m.toursDeJoueur += 1;
    m.dureesTour.push(horloge.maintenant() - depuisTour);
    for (const cle of tour) compter(m.avec, cle);
    if (RENCONTRES.some((r) => tour.has(r))) compter(m.avec, "rencontre");
    actif = null;
  };
  while (p.s.phase !== "podium") {
    const prochaine = horloge.prochaine;
    if (prochaine === null) throw new Error(`Partie figée (graine ${graine}, ${p.s.phase}, étape ${p.s.etape}, tour ${p.s.tour})`);
    if (garde++ > 400_000) throw new Error(`Partie sans fin (graine ${graine}, ${p.s.phase}, étape ${p.s.etape})`);
    horloge.avancer(Math.max(0, prochaine - horloge.maintenant()));
    const maintenant = horloge.maintenant();
    const joueur = p.s.phase === "tour_joueur" ? p.s.joueurActifId : null;
    if (joueur !== actif) {
      finirTour();
      tour = new Set();
      actif = joueur;
      depuisTour = maintenant;
      if (joueur && p.joueur(joueur).pieces >= p.api.prixBlink(joueur)) tour.add("de quoi payer");
    }
    if (p.s.phase === "tour_joueur") {
      if (p.s.etape === "route") tour.add("choix");
      if (p.s.etape === "station") tour.add("station");
    }
    if (p.s.phase === phase) continue;
    if (p.s.phase === "annonce_tour") {
      depuisTable = maintenant;
      m.toursDeTable += 1;
    }
    if (p.s.phase === "transition_mini_jeu") m.dureesTable.push(maintenant - depuisTable);
    if (phase === "mini_jeu") m.dureesMiniJeu.push(maintenant - depuisMiniJeu);
    if (p.s.phase === "mini_jeu") depuisMiniJeu = maintenant;
    if (p.s.phase === "bonus_fin") {
      m.avantBonus = p.s.joueurs.map((j) => j.blinks);
      premierAvant = p.classement()[0]?.id;
      compter(m.sommes, "blinks filants", p.s.fin?.blinksFilants.length ?? 0);
    }
    phase = p.s.phase;
  }
  m.parties = 1;
  compter(m.sommes, "durée", horloge.maintenant() - debut);
  const fin = p.s.fin?.classement ?? [];
  m.blinks = fin.map((x) => x.blinks);
  m.premierAchat = [premierAchat];
  if (fin[0]?.joueurId !== premierAvant) compter(m.fois, "vainqueur changé");
  m.pieces = fin.map((x) => x.pieces);
  m.ecartBlinks = [Math.max(...m.blinks) - Math.min(...m.blinks)];
  m.ecartPieces = [(fin[0]?.pieces ?? 0) - (fin.at(-1)?.pieces ?? 0)];
  const passage = p.s.ordre.map(suivi);
  if (COUTURES[graphe.plateau.id]) {
    m.boucles = passage.map((s) => s.compte.tours);
    m.tourBoucle = passage.map((s) => s.tourBoucle);
    m.bouclesSeul = passage.map((s) => (s.seul ? 1 : 0));
  }
  m.graines = passage.map((s) => s.graines);
  m.navettes = passage.map((s) => s.navettes);
  m.victoires = p.s.ordre.map((id) => (id === fin[0]?.joueurId ? 1 : 0));
  p.arreter();
  return m;
}

/** `--plateau` : l’identifiant d’un plateau connu, sinon le chemin d’une carte. */
export function plateauDe(c: Pick<Consigne, "plateau">): Plateau {
  if (c.plateau === null) return PLATEAU_POTAGER_SATURNE;
  return plateauParId(c.plateau) ?? (JSON.parse(readFileSync(c.plateau, "utf8")) as Plateau);
}

function jouerTout(c: Consigne): Mesures {
  const plateau = plateauDe(c);
  const graphe = new GraphePlateau(plateau);
  const reglages = reglagesDe(c);
  const total = vides();
  for (let i = 0; i < c.parties; i++) fusionner(total, jouer(c, c.premiereGraine + i, graphe, reglages));
  return total;
}

// ---------- Tableau ----------

const moyenne = (l: number[]): number => (l.length === 0 ? 0 : l.reduce((a, b) => a + b, 0) / l.length);
const quantile = (l: number[], q: number): number => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] ?? 0;
const nombre = (n: number, d = 1): string => n.toFixed(d).replace(".", ",");

const sansBlink = (l: number[]): string => `${nombre((100 * l.filter((b) => b === 0).length) / l.length)} %`;

/** Blinks du meilleur joueur de chaque partie (`blinks` range les joueurs partie par partie). */
const meilleurs = (m: Mesures, joueurs: number): number[] => Array.from({ length: m.parties }, (_, i) => Math.max(...m.blinks.slice(i * joueurs, (i + 1) * joueurs)));

/** Moyenne d’une liste rangée partie par partie, avec sa marge à 95 %. */
export function avecMarge(l: number[], joueurs: number): { moyenne: number; marge: number } {
  const parties = Array.from({ length: Math.floor(l.length / joueurs) }, (_, i) => moyenne(l.slice(i * joueurs, (i + 1) * joueurs)));
  const m = moyenne(parties);
  const variance = parties.reduce((t, x) => t + (x - m) ** 2, 0) / Math.max(1, parties.length - 1);
  return { moyenne: m, marge: 1.96 * Math.sqrt(variance / Math.max(1, parties.length)) };
}

const part = (lire: (m: Mesures) => boolean[]) => (m: Mesures, joueurs: number): string => {
  const l = lire(m).map(Number);
  if (l.length === 0) return "–";
  const { moyenne: x, marge } = avecMarge(l, joueurs);
  return `${nombre(100 * x)} ±${nombre(100 * marge)} %`;
};
const combien = (lire: (m: Mesures) => number[]) => (m: Mesures, joueurs: number): string => {
  if (lire(m).length === 0) return "–";
  const { moyenne: x, marge } = avecMarge(lire(m), joueurs);
  return `${nombre(x, 2)} ±${nombre(marge, 2)}`;
};

type Ligne = [string, (m: Mesures, joueurs: number) => string];

const parTour = (cle: string) => (m: Mesures) => `${nombre((100 * (m.avec[cle] ?? 0)) / m.toursDeJoueur)} %`;
const parPartie = (cle: string) => (m: Mesures) => nombre((m.fois[cle] ?? 0) / m.parties);
const secondes = (f: (m: Mesures) => number) => (m: Mesures) => `${nombre(f(m) / 1000)} s`;

const LIGNES: Ligne[] = [
  ["Tours de table", (m) => nombre(m.toursDeTable / m.parties)],
  ["Durée de la partie (min)", (m) => nombre((m.sommes["durée"] ?? 0) / m.parties / 60_000)],
  ["Joueurs ayant bouclé un tour", part((m) => m.boucles.map((n) => n > 0))],
  ["  sans échange ni téléportation", part((m) => m.bouclesSeul.map((n) => n > 0))],
  ["  tours complets par joueur", combien((m) => m.boucles)],
  ["  au tour de table", (m) => (m.boucles.length === 0 ? "–" : nombre(moyenne(m.tourBoucle.filter((t) => t > 0))))],
  ["Graines plantées, par joueur", combien((m) => m.graines)],
  ["  joueurs qui n’en plantent aucune", part((m) => m.graines.map((n) => n === 0))],
  ["Navettes prises, par joueur", combien((m) => m.navettes)],
  ["  joueurs qui n’en prennent aucune", part((m) => m.navettes.map((n) => n === 0))],
  ["Blinks par joueur, avant bonus", (m) => nombre(moyenne(m.avantBonus), 2)],
  ["  joueurs sans Blink", (m) => sansBlink(m.avantBonus)],
  ["  volés, par partie", parPartie("blink volé")],
  ["  tour du premier achat", (m) => nombre(moyenne(m.premierAchat.filter((t) => t > 0)))],
  ["  parties sans aucun achat", (m) => `${nombre((100 * m.premierAchat.filter((t) => t === 0).length) / m.parties)} %`],
  ["Blink reposé trop près d’un joueur", (m) => `${nombre((100 * (m.fois["blink posé trop près"] ?? 0)) / Math.max(1, m.fois["blink posé"] ?? 0))} %`],
  ["Blinks par joueur, à la fin", (m) => nombre(moyenne(m.blinks), 2)],
  ["  joueurs sans Blink", (m) => sansBlink(m.blinks)],
  ["  4 Blinks pour le meilleur", (m, n) => `${nombre((100 * meilleurs(m, n).filter((b) => b >= 4).length) / m.parties)} %`],
  ["  le plus de Blinks vu", (m) => String(Math.max(...m.blinks))],
  ["Blinks filants, par partie", (m) => nombre((m.sommes["blinks filants"] ?? 0) / m.parties)],
  ["  ils changent le vainqueur", (m) => `${nombre((100 * (m.fois["vainqueur changé"] ?? 0)) / m.parties)} %`],
  ["Écart premier/dernier, en Blinks", (m) => nombre(moyenne(m.ecartBlinks), 2)],
  ["Écart premier/dernier, en pièces", (m) => nombre(moyenne(m.ecartPieces))],
  ["Pièces par joueur, à la fin", (m) => nombre(moyenne(m.pieces))],
  ["Tours avec de quoi payer son Blink", parTour("de quoi payer")],
  ["Tours avec un choix de route", parTour("choix")],
  ["Tours avec une rencontre", parTour("rencontre")],
  ["  une Station", parTour("station")],
  ["  une attraction", parTour("attraction")],
  ["  un péage", parTour("peage")],
  ["  un duel", parTour("duel")],
  ["  le Tournesol payé", parTour("tournesol")],
  ["Tours avec un objet joué", parTour("objet")],
  ["Serre, par partie", parPartie("serre")],
  ["  Pousses plantées", parPartie("pousse plantee")],
  ["  péages", parPartie("peage")],
  ["  pièces par péage", (m) => nombre((m.sommes["+ pousse"] ?? 0) / Math.max(1, m.fois["peage"] ?? 0))],
  ["  pièces rapportées par Pousse", (m) => nombre((m.sommes["+ pousse"] ?? 0) / Math.max(1, m.fois["pousse plantee"] ?? 0))],
  ["Chaos, par partie", parPartie("chaos")],
  ["Objets trouvés dans un cadeau", parPartie("cadeau")],
  ["Lunette, par partie", parPartie("lunette")],
  ["  Blinks déplacés", parPartie("blink déplacé")],
  ["Pie, par partie", parPartie("pie")],
  ["Cueillette, par partie", parPartie("cueillette")],
  ["  paniers perdus", (m) => `${nombre((100 * (m.fois["panier perdu"] ?? 0)) / Math.max(1, (m.fois["panier perdu"] ?? 0) + (m.fois["panier gardé"] ?? 0)))} %`],
  ["Tournesol payé, par partie", parPartie("tournesol")],
  ["Duels, par partie", parPartie("duel")],
  ["Citerne vidée, par partie", parPartie("citerne")],
  ["  pièces d’un coup", (m) => nombre((m.sommes["citerne vidée"] ?? 0) / Math.max(1, m.fois["citerne"] ?? 0))],
  ["Notions nouvelles, tours 1, 2, 3", (m) => [1, 2, 3].map((t) => nombre((m.fois[`notion, tour ${t}`] ?? 0) / m.parties)).join(" ")],
  ["  dans toute la partie", (m) => nombre([1, 2, 3, 4].reduce((t, k) => t + (m.fois[`notion, tour ${k}`] ?? 0), 0) / m.parties)],
  ["Tour d’un joueur, moyenne", secondes((m) => moyenne(m.dureesTour))],
  ["  neuf sur dix sous", secondes((m) => quantile(m.dureesTour, 0.9))],
  ["Tour de table, plateau seul", secondes((m) => moyenne(m.dureesTable))],
  ["  par joueur", (m, n) => `${nombre(moyenne(m.dureesTable) / 1000 / n)} s`],
  ["Mini-jeu, moyenne", secondes((m) => moyenne(m.dureesMiniJeu))],
];

function imprimer(resultats: Map<number, Mesures>): void {
  const tailles = [...resultats.keys()];
  console.log(`\n${"".padEnd(36)}${tailles.map((n) => `${n} joueurs`.padStart(12)).join("")}`);
  for (const [nom, lire] of LIGNES) {
    console.log(`${nom.padEnd(36)}${tailles.map((n) => lire(resultats.get(n) as Mesures, n).padStart(12)).join("")}`);
  }
}

/** Part des victoires selon l’ordre de passage, rapportée à la part attendue (1 : ni avantage, ni handicap). */
function imprimerRangs(resultats: Map<number, Mesures>): void {
  console.log("\nVictoires selon l’ordre de passage (entre parenthèses : fois sa part)");
  for (const [n, m] of resultats) {
    const rangs = Array.from({ length: n }, (_, r) => moyenne(m.victoires.filter((_, i) => i % n === r)));
    const marge = 1.96 * Math.sqrt((1 / n) * (1 - 1 / n) / m.parties);
    console.log(`${n} joueurs, ${nombre(100 / n)} % attendus, ±${nombre(100 * marge)} : ${rangs.map((v) => `${nombre(100 * v)} % (${nombre(v * n, 2)})`).join("  ")}`);
  }
}

/** Pièces gagnées et perdues par joueur et par partie, par cause : l’argent sert-il ? */
function imprimerPieces(resultats: Map<number, Mesures>): void {
  const tailles = [...resultats.keys()];
  const causes = new Set<string>();
  for (const m of resultats.values()) for (const k of Object.keys(m.sommes)) if (/^[+-] /.test(k)) causes.add(k);
  const lire = (cle: string, n: number): number => {
    const m = resultats.get(n) as Mesures;
    return (m.sommes[cle] ?? 0) / m.blinks.length;
  };
  const poids = (cle: string): number => tailles.reduce((t, n) => t + lire(cle, n), 0);
  console.log("\nPièces par joueur et par partie, par cause");
  for (const cle of [...causes].sort((a, b) => poids(b) - poids(a))) console.log(`${cle.padEnd(36)}${tailles.map((n) => nombre(lire(cle, n)).padStart(12)).join("")}`);
}

// ---------- Lancement ----------

function argument(nom: string): string | null {
  const i = process.argv.indexOf(`--${nom}`);
  return i < 0 ? null : (process.argv[i + 1] ?? null);
}

/** Répartit les parties sur plusieurs processus. */
async function mesurer(c: Consigne, fils: number): Promise<Mesures> {
  const total = vides();
  const part = Math.ceil(c.parties / fils);
  const lots: Consigne[] = [];
  for (let fait = 0; fait < c.parties; fait += part) lots.push({ ...c, parties: Math.min(part, c.parties - fait), premiereGraine: c.premiereGraine + fait });
  await Promise.all(
    lots.map(
      (lot) =>
        new Promise<void>((ok, echec) => {
          const enfant = fork(fileURLToPath(import.meta.url), [], { env: { ...process.env, EQUILIBRE_LOT: JSON.stringify(lot) } });
          enfant.on("message", (m) => fusionner(total, m as Mesures));
          enfant.on("exit", (code) => (code === 0 ? ok() : echec(new Error(`Un lot a échoué (code ${code}).`))));
        }),
    ),
  );
  return total;
}

async function lancer(): Promise<void> {
  const lot = process.env["EQUILIBRE_LOT"];
  if (lot) {
    process.send?.(jouerTout(JSON.parse(lot) as Consigne), () => process.exit(0));
    return;
  }
  const commun = {
    parties: Number(argument("parties") ?? 300),
    premiereGraine: Number(argument("graine") ?? 1),
    duree: Number(argument("duree") ?? 90),
    sansAttractions: process.argv.includes("--sans-attractions"),
    plateau: argument("plateau"),
    regler: (argument("regler") ?? "").split(",").filter(Boolean),
  };
  const tailles = (argument("joueurs") ?? "3,4,6,8").split(",").map(Number);
  const depart = Date.now();
  const resultats = new Map<number, Mesures>();
  for (const joueurs of tailles) resultats.set(joueurs, await mesurer({ ...commun, joueurs }, Number(argument("fils") ?? 5)));
  console.log(`${commun.parties} parties de ${commun.duree} min par taille, ${commun.plateau ?? "Potager de Saturne"}, attractions ${commun.sansAttractions ? "coupées" : "actives"}${commun.regler.length > 0 ? `, ${commun.regler.join(", ")}` : ""} (${nombre((Date.now() - depart) / 1000)} s de calcul)`);
  imprimer(resultats);
  imprimerRangs(resultats);
  if (process.argv.includes("--pieces")) imprimerPieces(resultats);
}

// Un essai du serveur importe ce fichier : il ne lance alors aucune partie.
if (process.argv[1] === fileURLToPath(import.meta.url)) void lancer();
