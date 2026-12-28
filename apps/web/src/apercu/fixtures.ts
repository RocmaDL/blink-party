// États d’exemple pour /apercu : aucun serveur n’est nécessaire.

import { PRESENTATIONS, type EtapeTourJoueur, type EtatPrive, type EtatPublic, type Evenement, type JoueurPublic, type Phase, type VueTeleCompteJuste, type VueTelephoneCompteJuste } from "@blink/shared";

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
      { id: "station", libelle: "Le plus d’achats à la boutique" },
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
    phaseFinA: null, // aucun compte à rebours sur le parcours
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

/** La manche d’essai d’un mini-jeu en cours : le même écran, et le vote pour la passer. */
export function enEntrainement(etat: EtatPublic, passes: string[] = []): EtatPublic {
  const mj = etat.miniJeu!;
  return { ...etat, sousPhase: "entrainement", miniJeu: { ...mj, sousPhase: "entrainement", entrainement: { cle: `entrainement:${mj.numero}`, passes, attendus: 4 } } };
}

/** Un film de présentation par-dessus cet écran. */
export function enPresentation(etat: EtatPublic, id: string, passes: string[] = []): EtatPublic {
  const { titre, resume, dureeMs } = PRESENTATIONS[id]!;
  return { ...etat, presentation: { id, titre, resume, finA: Date.now() + dureeMs + 5000, cle: `presentation:${id}`, passes, attendus: 4 } };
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
        { categorie: "voyage", libelle: "Grand voyage", statistique: "Cases parcourues", gagnants: ["j3"], top: [{ joueurId: "j2", valeur: 61 }, { joueurId: "j3", valeur: 58 }, { joueurId: "j5", valeur: 49 }] },
      ],
      tirage: false,
    },
    // séquence des Blinks filants : 4 s + 3 × 15 s, `ecouleFilantsMs` depuis le début
    ...(phase === "bonus_fin" ? { phaseFinA: Date.now() + 49_000 - ecouleFilantsMs } : {}),
  };
}

/** Pourquoi chacun gagne son Blink filant, comme le serveur l’écrit. Le troisième titre va au deuxième. */
export function evenementsFilants(): Evenement[] {
  const phrases = { gachette: "Tom gagne un Blink filant\u00A0: Touche-à-tout.", tirelire: "Inès gagne un Blink filant\u00A0: Tirelire.", voyage: "Léa, deuxième, gagne le Blink filant «\u00A0Grand voyage\u00A0»\u00A0: Tom en a déjà un." };
  return Object.entries(phrases).map(([categorie, phrase], i) => ({ id: `f${i}`, tour: 12, type: "scene", nom: "blink_filant", dureeMs: 15_000, donnees: { categorie, phrase } }));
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

/** Trois événements que la télé dit à voix haute, chacun quand le plateau commence à le montrer. */
export function evenementsParles(): Evenement[] {
  return [
    { id: "v1", tour: 9, type: "nouveaute", nouveaute: "chaos", titre: "Les cases Chaos", texte: "Personne ne sait ce qui va tomber.", cases: [], dureeMs: 4000 },
    { id: "v2", tour: 9, type: "notion", notion: "chaos", texte: "Case Chaos. Bonne chance.", premiere: true, dureeMs: 3000 },
    { id: "v3", tour: 9, type: "chaos", joueurId: "j1", evenementChaos: "jackpot", libelle: "Jackpot", description: "Vingt-cinq pièces.", bon: true },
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
  const pot = { pot: 2, pots: 5, essai: false, dernier: false, points: 100, mode: "tri" } as const;
  const issue = { gagnant: true, departage: null };
  return {
    tele: {
      intro: { etape: "intro", regle: MINI_JEU.regle, rappel: false },
      jeu: { etape: "saisie", ...pot, finA: Date.now() + 60_000, dureeMs: 60_000, depart: null, repondus: ["j1", "j3", "j5"], attendus: ["j2", "j4", "j6"] },
      presque: { etape: "saisie", ...pot, finA: Date.now() + 8_000, dureeMs: 60_000, depart: null, repondus: ["j1", "j3", "j5", "j2"], attendus: ["j4", "j6"] },
      revelation: {
        etape: "revelation",
        ...pot,
        bonNombre: 34,
        des: 6,
        reponses: ([["j3", 34, 0, 200], ["j1", 32, 2, 50], ["j5", 37, 3, 25], ["j2", 41, 7, 0], ["j6", 20, 14, 0], ["j4", null, null, 0]] as const).map(([joueurId, valeur, ecart, gain]) => ({ joueurId, valeur, ecart, gain })),
      },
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
      saisie: { etape: "saisie", ...pot, finA: Date.now() + 60_000, dureeMs: 60_000, depart: null, min: 0, max: 400, valeurEnvoyee: null, brouillon: null },
      envoye: { etape: "saisie", ...pot, finA: Date.now() + 40_000, dureeMs: 60_000, depart: null, min: 0, max: 400, valeurEnvoyee: 90, brouillon: null },
      resultats: { etape: "resultats", rang: 2, total: 875, justes: 1, issue },
    } satisfies Record<string, VueTelephoneCompteJuste>,
  };
}
