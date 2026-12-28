// États d’exemple pour /apercu : aucun serveur n’est nécessaire.

import type { EtapeTourJoueur, EtatPrive, EtatPublic, Evenement, JoueurPublic, Phase, VueTeleCompteJuste, VueTelephoneCompteJuste } from "@blink/shared";

const NOMS: Pick<JoueurPublic, "pseudo" | "astre" | "couleur" | "estBot">[] = [
  { pseudo: "Inès", astre: "comete", couleur: "pomme", estBot: false },
  { pseudo: "Tom", astre: "anneau", couleur: "tomate", estBot: false },
  { pseudo: "Léa", astre: "soleil", couleur: "mandarine", estBot: false },
  { pseudo: "Samir", astre: "nuage", couleur: "lagon", estBot: false },
  { pseudo: "Nina", astre: "croissant", couleur: "ciel", estBot: false },
  { pseudo: "Bot Lune", astre: "fusee", couleur: "lune", estBot: true },
];
const POSITIONS = ["P01", "P05", "P09", "P12", "P14", "P02"];
const BLINKS = [3, 2, 2, 1, 1, 0];
const PIECES = [124, 31, 12, 18, 7, 9];
/** Prix de base du Blink ; chaque joueur paie une fois ce prix de plus par Blink qu’il possède. */
const PRIX_BLINK = 30;

export function joueurs(n = 6): JoueurPublic[] {
  return NOMS.slice(0, n).map((x, i) => ({
    id: `j${i + 1}`,
    ...x,
    connecte: i !== 3,
    position: POSITIONS[i] ?? null,
    pieces: PIECES[i] ?? 0,
    blinks: BLINKS[i] ?? 0,
    prixBlink: PRIX_BLINK * (1 + (BLINKS[i] ?? 0)),
    nbObjets: i % 3,
    rang: i + 1,
    effets: [],
    aAgi: i % 2 === 0,
    tourArrivee: 1,
  }));
}

export function etatBase(phase: Phase, surcharge: Partial<EtatPublic> = {}): EtatPublic {
  const maintenant = Date.now();
  const js = joueurs();
  return {
    version: 1,
    code: "K7PX",
    phase,
    sousPhase: null,
    maintenantServeur: maintenant,
    phaseFinA: maintenant + 11000,
    reglages: { dureeMinutes: 90, toursTotal: 11, modeTest: false },
    heureFinEstimee: maintenant + 60 * 60000,
    tour: 4,
    capitaineId: "j1",
    joueurs: js,
    classement: js.map((j) => j.id),
    ordre: [],
    joueurActifId: null,
    etape: null,
    pasRestants: null,
    plateau: { id: "potager-saturne", navetteOuverte: 2, caseBlink: "P19", prixBlink: PRIX_BLINK },
    categoriesBlinksFilants: [
      { id: "objets", libelle: "Le plus d’objets utilisés" },
      { id: "pieces", libelle: "Le plus de pièces gagnées" },
      { id: "station", libelle: "Le plus d’achats à la Station" },
      { id: "chaos", libelle: "Le plus de cases Chaos" },
    ],
    miniJeu: null,
    fin: null,
    ...surcharge,
  };
}

/** Un tour de joueur à une étape donnée (ordre de passage fixé, `joueurActifId` en cours). */
export function etatTour(etape: EtapeTourJoueur, joueurActifId: string, surcharge: Partial<EtatPublic> = {}): EtatPublic {
  return etatBase("tour_joueur", {
    ordre: ["j2", "j1", "j3", "j5", "j4", "j6"],
    joueurActifId,
    etape,
    pasRestants: etape === "deplacement" ? 3 : null,
    phaseFinA: etape === "choix" ? Date.now() + 14000 : etape === "route" || etape === "blink" || etape === "station" ? Date.now() + 6000 : null,
    ...surcharge,
  });
}

export function etatLobby(surcharge: Partial<EtatPublic> = {}): EtatPublic {
  const js = joueurs(4).map((j) => ({ ...j, position: null, pieces: 0, blinks: 0, connecte: true, aAgi: false }));
  return etatBase("lobby", { joueurs: js, classement: [], tour: 0, phaseFinA: null, ...surcharge });
}

const MINI_JEU = { id: "compte-juste", nom: "Compte juste", regle: "Compte les pièces du pot avant qu’il se ferme\u00a0: le plus proche emporte les points.", numero: 2 };

export function etatMiniJeu(sous: "intro" | "jeu" | "resultats"): EtatPublic {
  return etatBase("mini_jeu", { sousPhase: sous, miniJeu: { ...MINI_JEU, sousPhase: sous }, phaseFinA: Date.now() + 38000 });
}

export function etatFin(phase: "bonus_fin" | "podium", ecouleFilantsMs = 0): EtatPublic {
  const base = etatBase(phase);
  const ordre = [...base.joueurs].sort((a, b) => b.blinks - a.blinks || b.pieces - a.pieces);
  return {
    ...base,
    tour: 12,
    classement: ordre.map((j) => j.id),
    fin: {
      classement: ordre.map((j, i) => ({ joueurId: j.id, rang: i + 1, blinks: j.blinks + (i === 1 ? 1 : 0), pieces: j.pieces })),
      blinksFilants: [
        { categorie: "gachette", libelle: "Touche-à-tout", statistique: "Objets utilisés", gagnants: ["j2"], top: [{ joueurId: "j2", valeur: 6 }, { joueurId: "j4", valeur: 4 }, { joueurId: "j1", valeur: 3 }] },
        { categorie: "tirelire", libelle: "Tirelire", statistique: "Pièces en poche à la fin", gagnants: ["j1"], top: [{ joueurId: "j1", valeur: 31 }, { joueurId: "j3", valeur: 22 }, { joueurId: "j6", valeur: 15 }] },
      ],
      tirage: false,
    },
    // séquence des Blinks filants : 4 s + 2 × 15 s, `ecouleFilantsMs` depuis le début
    ...(phase === "bonus_fin" ? { phaseFinA: Date.now() + 34_000 - ecouleFilantsMs } : {}),
  };
}

export function evenementsRecompenses(): Evenement[] {
  return [
    { id: "r1", tour: 4, type: "pieces", joueurId: "j3", delta: 8, raison: "clin d’œil, rang 1" },
    { id: "r2", tour: 4, type: "pieces", joueurId: "j1", delta: 6, raison: "clin d’œil, rang 2" },
    { id: "r3", tour: 4, type: "pieces", joueurId: "j5", delta: 5, raison: "clin d’œil, rang 3" },
    { id: "r4", tour: 4, type: "pieces", joueurId: "j2", delta: 4, raison: "clin d’œil, rang 4" },
    { id: "r5", tour: 4, type: "pieces", joueurId: "j6", delta: 3, raison: "clin d’œil, rang 5" },
    { id: "r6", tour: 4, type: "pieces", joueurId: "j4", delta: 2, raison: "clin d’œil, rang 6" },
    { id: "r7", tour: 4, type: "objet_gagne", joueurId: "j3", source: "mini_jeu" },
  ];
}

export function privePour(surcharge: Partial<EtatPrive> = {}): EtatPrive {
  return {
    joueurId: "j1",
    estCapitaine: true,
    inventaire: ["de_double", "bouclier"],
    deTire: null,
    actionAttendue: { type: "attente" },
    profilPropose: { pseudo: "Inès", astre: "comete", couleur: "pomme" },
    astresPris: ["anneau", "soleil"],
    couleursPrises: ["tomate", "mandarine"],
    ...surcharge,
  };
}

export function vuesCompteJuste() {
  const pot = { pot: 4, dernier: false, points: 100, mode: "coup-d-oeil" } as const;
  const issue = { gagnant: true, departage: null };
  return {
    tele: {
      intro: { etape: "intro", regle: MINI_JEU.regle, rappel: false },
      jeu: { etape: "saisie", ...pot, finA: Date.now() + 14_000, depart: null, repondus: ["j1", "j3", "j5"], attendus: ["j2", "j4", "j6"] },
      resultats: {
        etape: "resultats",
        classement: [
          { joueurId: "j3", points: 1150, justes: 2 },
          { joueurId: "j1", points: 875, justes: 1 },
          { joueurId: "j5", points: 600, justes: 0 },
          { joueurId: "j2", points: 350, justes: 1 },
          { joueurId: "j6", points: 125, justes: 0 },
          { joueurId: "j4", points: 0, justes: 0 },
        ],
        issue,
      },
    } satisfies Record<string, VueTeleCompteJuste>,
    telephone: {
      intro: { etape: "intro", regle: MINI_JEU.regle },
      saisie: { etape: "saisie", ...pot, finA: Date.now() + 14_000, depart: null, min: 0, max: 400, valeurEnvoyee: null },
      envoye: { etape: "saisie", ...pot, finA: Date.now() + 9_000, depart: null, min: 0, max: 400, valeurEnvoyee: 90 },
      resultats: { etape: "resultats", rang: 2, total: 875, justes: 1, issue },
    } satisfies Record<string, VueTelephoneCompteJuste>,
  };
}
