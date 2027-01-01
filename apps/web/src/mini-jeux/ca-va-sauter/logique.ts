// Logique pure de « Ça va sauter » côté écrans : la frappe, les lettres mises en valeur, le débit des messages, les paliers de
// la tension, la place des joueurs autour de la bombe. Aucune règle du jeu : le serveur décide seul de ce qui est accepté.
// Tests : ../ca-va-sauter.test.ts. Aucun import à l’exécution : Node lit ce fichier tel quel.

// ---------- La frappe ----------

/** La lettre d’une touche de clavier d’ordinateur, de A à Z sans accent (« é » donne E), ou `null`. */
export function lettreDeTouche(touche: string): string | null {
  const nue = touche.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
  return /^[A-Z]$/.test(nue) ? nue : null;
}

export const ajouterLettre = (frappe: string, lettre: string, max: number): string => (frappe.length < max ? frappe + lettre : frappe);
export const effacerLettre = (frappe: string): string => frappe.slice(0, -1);

// ---------- Les lettres imposées dans le mot ----------

export interface Morceau {
  texte: string;
  /** Vrai : ce sont les lettres imposées. */
  cle: boolean;
}

/** Coupe le mot autour des lettres imposées, à leur première apparition. */
export function mettreEnValeur(mot: string, lettres: string): Morceau[] {
  const i = lettres ? mot.indexOf(lettres) : -1;
  if (i < 0) return mot ? [{ texte: mot, cle: false }] : [];
  return [
    { texte: mot.slice(0, i), cle: false },
    { texte: lettres, cle: true },
    { texte: mot.slice(i + lettres.length), cle: false },
  ].filter((m) => m.texte !== "");
}

// ---------- Le débit des messages ----------

export interface Horloge {
  maintenant: () => number;
  /** Lance `action` après `ms` ; rend de quoi l’annuler. */
  apres: (ms: number, action: () => void) => () => void;
}

export interface Debit {
  /** Nouvelle frappe : envoyée tout de suite si le débit le permet, sinon au premier moment possible. */
  pousser: (valeur: string) => void;
  /** Envoie sans attendre la frappe retenue : juste avant de proposer le mot. */
  vider: () => void;
  /** Oublie la frappe retenue : le tour est fini. */
  arreter: () => void;
}

/** Au plus un envoi toutes les `intervalleMs`. Les frappes du milieu peuvent sauter, jamais la dernière. */
export function creerDebit(envoyer: (valeur: string) => void, intervalleMs: number, horloge: Horloge): Debit {
  let dernierA = -Infinity;
  let retenue: string | null = null;
  let annuler: (() => void) | null = null;
  const partir = (valeur: string) => {
    dernierA = horloge.maintenant();
    retenue = null;
    annuler?.();
    annuler = null;
    envoyer(valeur);
  };
  return {
    pousser(valeur) {
      const attente = dernierA + intervalleMs - horloge.maintenant();
      if (attente <= 0) return partir(valeur);
      retenue = valeur;
      annuler ??= horloge.apres(attente, () => {
        annuler = null;
        if (retenue !== null) partir(retenue);
      });
    },
    vider() {
      if (retenue !== null) partir(retenue);
    },
    arreter() {
      annuler?.();
      annuler = null;
      retenue = null;
    },
  };
}

// ---------- La tension ----------

/** Les quatre paliers de la peur. Tout suit cette seule échelle, qui ne redescend jamais pour une même bombe : dessin, décor, son, téléphones. */
export type Palier = "calme" | "inquiet" | "alerte" | "panique";
export const PALIERS: readonly Palier[] = ["calme", "inquiet", "alerte", "panique"];
/** Où commence chaque palier. Le dernier vaut `SAUTER_PANIQUE` (@blink/shared) : le point de non-retour. */
export const SEUILS: Record<Palier, number> = { calme: 0, inquiet: 0.3, alerte: 0.55, panique: 0.8 };

export const borner = (t: number): number => (Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0);

/** Le palier de cette tension. */
export const palierDe = (tension: number): Palier => [...PALIERS].reverse().find((p) => borner(tension) >= SEUILS[p]) ?? "calme";
/** Passé le point de non-retour, la part de folie : de 0 à 1. Tout ce qui dénature l’image en dépend. */
export const folieDe = (tension: number): number => Math.round(borner((borner(tension) - SEUILS.panique) / (1 - SEUILS.panique)) * 100) / 100;

/** À partir de l’alerte, la bombe est une ogive. */
export const estOgive = (palier: Palier): boolean => palier === "alerte" || palier === "panique";
/**
 * La mue : la ronde avale sa mèche, sa coque s’ouvre, l’ogive pousse dedans, et les deux moitiés de coque deviennent les ailerons.
 * Une seule horloge pour l’image (`--mue`, tele-sauter.css) et pour le son : les temps forts sont des parts de la durée.
 */
export const MUE_MS = 1900;
export const MUE = { ouvre: 0.26, plaque: 0.86 } as const;
export const SONS_MUE = [
  { a: 0, cle: "bombe_metal_1", volume: 1.1, vitesse: 0.62 },
  { a: MUE.ouvre, cle: "bombe_fissure_1", volume: 1.15, vitesse: 0.86 },
  { a: 0.6, cle: "bombe_metal_3", volume: 0.8, vitesse: 1.25 },
  { a: MUE.plaque, cle: "bombe_coup", volume: 1.1, vitesse: 0.92 },
] as const;
export interface EtatMue {
  ogive: boolean;
  /** Vrai si on l’a vue se changer : un écran ouvert en pleine alerte trouve l’ogive déjà là. */
  mue: boolean;
}
export const mueDepart = (palier: Palier): EtatMue => ({ ogive: estOgive(palier), mue: false });
export const mueSuivante = (e: EtatMue, palier: Palier): EtatMue => (estOgive(palier) === e.ogive ? e : { ogive: !e.ogive, mue: !e.ogive });

/** Une cadence, en ms : muette sous `debut`, puis de `lent` à `rapide`, en accélérant sans cesse. */
const cadence = (debut: number, lent: number, rapide: number) => (tension: number): number | null =>
  borner(tension) < debut ? null : Math.round(lent * (rapide / lent) ** ((borner(tension) - debut) / (1 - debut)));

/** Entre deux tics du réveil : une seconde au calme, un roulement dans la panique. */
export const entreDeuxTics = (tension: number): number => Math.round(980 * (52 / 980) ** borner(tension) ** 1.25);
/** Le bip du détonateur : il finit en un seul cri (le son dure 85 ms). */
export const entreDeuxBips = cadence(0.42, 1300, 84);
export const entreDeuxCoeurs = cadence(SEUILS.inquiet, 1100, 340);
/** Le métal qui plie. */
export const entreDeuxMetaux = cadence(0.36, 6500, 1500);
/** Les rafales du compteur Geiger. */
export const entreDeuxRafales = cadence(SEUILS.alerte, 2300, 380);
/** Les pannes d’image, avec leur arc électrique : jamais trois par seconde (épilepsie). */
export const entreDeuxPannes = cadence(0.62, 5200, 640);
export const entreDeuxCordes = cadence(SEUILS.panique, 660, 205);
/** L’alarme dure 1,05 s : au bout de la panique, elle ne s’arrête plus. */
export const entreDeuxAlarmes = cadence(SEUILS.panique, 2300, 1060);

/** Les pas de la bête derrière la colline : lointains à l’alerte, puis elle court. */
export const entreDeuxPas = cadence(0.5, 2600, 520);
/** Son grognement dure une seconde et demie : elle reprend à peine son souffle. */
export const entreDeuxGrognements = cadence(0.7, 7000, 2100);
/**
 * Les secousses de toute l’image, pas et pannes ensemble. Un trait d’encre qui va et vient est un éclair, et une seconde n’en montre que
 * trois au plus (épilepsie) : deux ici, la troisième reste à l’explosion, qui peut venir n’importe quand.
 */
export const SECOUSSES_MAX = 2;
/** Les secousses de la dernière seconde, celle-ci comprise ; `null` s’il y en a déjà trop. */
export const compterSecousse = (passees: readonly number[], maintenant: number): number[] | null => {
  const recentes = passees.filter((t) => maintenant - t < 1000);
  return recentes.length < SECOUSSES_MAX ? [...recentes, maintenant] : null;
};
/** L’essaim qui tourne autour de celui qui tient la bombe : la part de mouches déjà là, de 0 à 1. */
export const essaim = (tension: number): number => Math.round(Math.max(0, (borner(tension) - 0.58) / 0.42) * 100) / 100;

/** La fausse fin : tout s’arrête, noir et silence, comme juste avant l’explosion. Puis les mâchoires claquent, et ça repart de plus belle. */
export const FEINTE_MS = 700;
/** Quand viendra la fausse fin de cette bombe, en part de folie. `null` : pas cette fois, sinon on s’y attendrait. */
export const tirerFeinte = (hasard: () => number): number | null => (hasard() < 0.75 ? Math.round((0.25 + 0.4 * hasard()) * 100) / 100 : null);

/** Où la bombe se fend d’un cran de plus : une fissure, un éclat de verre. */
export const CASSURES = [0.45, 0.6, 0.72, 0.84, 0.94] as const;
export const cassures = (tension: number): number => CASSURES.filter((c) => borner(tension) >= c).length;

/** Les impacts dans la vitre de la télé : un de plus à chaque explosion, et ils restent jusqu’à la fin de la partie. */
export const impacts = (sautes: number): number => (sautes > 0 ? sautes + 1 : 0);

/** Taille de la bombe, depuis ses pieds : elle gonfle avec la tension, et d’un cran de plus dans la panique. Sa pointe s’arrête sous le bandeau. */
export const gonfle = (tension: number): number => Math.round((1.14 + 0.12 * borner(tension) + 0.1 * folieDe(tension)) * 1000) / 1000;
/** La grande aiguille de l’horloge de l’apocalypse, en degrés : de moins vingt à presque minuit. Minuit, c’est l’explosion. */
export const aiguilleMinuit = (tension: number): number => Math.round(-120 + 116 * borner(tension));
/** L’aiguille du compteur Geiger, en degrés : du calme plat au fond du cadran. */
export const aiguilleGeiger = (tension: number): number => Math.round(-66 + 132 * borner(tension) ** 1.2);

/** Force de tout le son de la bombe : presque un murmure au début, et il reste de la place au-dessus de la panique pour l’explosion. */
export const forceDuSon = (tension: number): number => Math.round((0.19 + 0.16 * borner(tension) + 0.15 * folieDe(tension)) * 1000) / 1000;
export const FORCE_EXPLOSION = 1.15;

/** La violence de l’explosion, de 0 à 1 : celle de la tension qui l’a précédée, et un cran de plus à chaque bombe. La dernière arrache tout ; à l’essai, moitié moins. */
export const puissance = (tension: number, sautes: number, total: number, essai: boolean): number => {
  const rang = Math.min(1, sautes / Math.max(1, total - 1));
  return Math.round(borner(tension) ** 2 * (essai ? 0.4 : 0.65 + 0.35 * rang) * 100) / 100;
};

/** Vitesse de la musique : elle grimpe avec la tension, et d’un cran à chaque mot du combo. */
export const vitesseMusique = (tension: number, combo: number): number => Math.round((0.94 + 0.2 * borner(tension) + 0.035 * Math.min(8, Math.max(0, combo))) * 1000) / 1000;
/** Le vol de la bombe d’un joueur à l’autre, en ms : de plus en plus court quand les mots s’enchaînent. */
export const dureeDuVol = (combo: number): number => Math.max(170, 440 - 45 * Math.max(0, combo));

/**
 * Ce que fait un téléphone : un motif, et le temps avant de recommencer. `null` : rien. Celui qui a la bombe la sent battre dès
 * l’inquiétude ; dans la panique, tous la sentent.
 */
export function vibration(tension: number, aMoi: boolean): { motif: number[]; toutesLesMs: number } | null {
  const palier = palierDe(tension);
  if (!aMoi) return palier === "panique" ? { motif: [45], toutesLesMs: Math.round(1000 - 480 * folieDe(tension)) } : null;
  if (palier === "calme") return null;
  const toutesLesMs = Math.round(1500 - 1080 * ((borner(tension) - SEUILS.inquiet) / (1 - SEUILS.inquiet)));
  return { motif: palier === "panique" ? [110, 40, 110] : palier === "alerte" ? [60, 70, 60] : [40], toutesLesMs };
}
/** Le compteur Geiger dans la main de celui qui tient la bombe : combien de crépitements par seconde. */
export const crepitement = (tension: number): number => (borner(tension) < SEUILS.inquiet ? 0 : Math.round(2 * 17 ** ((borner(tension) - SEUILS.inquiet) / (1 - SEUILS.inquiet))));
/** Le bip de chaque téléphone, en Hz : un demi-ton d’écart entre voisins. Toute la table ensemble sonne faux, exprès. */
export const noteDuTelephone = (rang: number): number => Math.round(740 * 2 ** ((((rang % 8) + 8) % 8) / 12));

/** Le point de non-retour, sur tous les téléphones. */
export const COUPURE = [260, 90, 260] as const;
/** L’explosion, sur tous les téléphones : 0,4 s de silence comme à la télé, puis la rafale. */
export const RAFALE = [0, 400, 420, 60, 90, 50, 90, 50, 260, 90, 60, 60, 60, 120, 400] as const;

/** L’image figée avant le souffle : la même pour la télé, le son et les téléphones. */
export const FIGE_MS = 400;

/**
 * Les images d’impact, comme dans l’animation japonaise : au moment du choc, quelques dessins au trait, en noir et blanc pur, chacun deux
 * images de cinéma. On ne les lit pas, on les reçoit. Le fond change le moins possible : chaque passage du noir au blanc est un éclair, et
 * plus de trois par seconde peuvent déclencher une crise d’épilepsie (WCAG 2.3.1). Ici deux, boule de feu comprise.
 */
export const IMPACT_MS = 84;
export const IMPACTS = ["blanc", "noir", "noir", "blanc"] as const;

/** Le même bruit lancé quatre fois, presque ensemble (Rocma, 29/12/2026) : une seule explosion, quatre fois plus épaisse. */
export const DEPARTS_S = [0, 0.01, 0.02, 0.03] as const;
/** Puis elle recommence, en secondes après le choc. Une seule fois à l’essai. */
export const salves = (puissance: number): number[] => [0.36, 0.74, 1.3, 2].slice(0, puissance < 0.45 ? 1 : 3 + Math.round(puissance));

// ---------- La scène, sur la télé : 1728 × 972 px, toute la zone sûre ----------

/** Un pion debout : le milieu de ses pieds, et le côté de sa boîte. */
export interface Place {
  x: number;
  y: number;
  taille: number;
}

export const LARGE = 1728;
/** Le bandeau « Au tour de… » finit ici. */
export const HAUT = 120;
/** Le mot tapé : une carte qui ne bouge jamais, en bas au milieu. L’œil sait où lire, même quand tout tremble. */
export const MOT = { gauche: 484, haut: 850, large: 760 };
/** Celui qui a la bombe la porte sur la tête, immense ; la carte du mot lui cache les pieds. */
export const PORTEUR: Place = { x: LARGE / 2, y: 930, taille: 400 };
/** Où sont les pieds de la bombe : sur sa tête, ou par terre en duel et quand personne ne l’a encore. */
export const PIEDS = { portee: 640, posee: 846 };
/** Par terre, elle a la place de grandir. */
export const POSEE = 1.24;

/** Un côté de la scène selon combien s’y tiennent : la colline du bas d’abord, contre le milieu, puis celle du haut. L’autre côté est son miroir. */
export type Cotes = readonly { taille: number; ou: readonly (readonly [number, number])[] }[];
const COTES: Cotes = [
  { taille: 0, ou: [] },
  { taille: 300, ou: [[262, 802]] },
  { taille: 250, ou: [[312, 812], [200, 486]] },
  { taille: 220, ou: [[398, 784], [146, 812], [240, 472]] },
  { taille: 206, ou: [[376, 800], [146, 858], [146, 506], [376, 444]] },
  { taille: 190, ou: [[385, 780], [146, 926], [146, 633], [385, 486], [146, 340]] },
];

/**
 * Ceux qui attendent la bombe, dans l’ordre où elle leur arrive : le prochain en bas à gauche, tout contre elle, puis le tour de la
 * scène, et celui qui vient de s’en débarrasser en bas à droite. À chaque passage, la file avance d’un cran. La roulette à tartes a
 * ses propres `cotes`.
 */
export function placesDeLaFile(nombre: number, cotes = COTES): Place[] {
  const gauche = Math.ceil(nombre / 2);
  const taille = cotes[gauche]?.taille ?? 0;
  const cote = (n: number): Place[] => (cotes[n]?.ou ?? []).map(([x, y]) => ({ x, y, taille }));
  return [...cote(gauche), ...cote(nombre - gauche).reverse().map((p) => ({ ...p, x: LARGE - p.x }))];
}

/** En s’écartant de la bombe, personne ne sort de l’image, ni le nom de douze lettres sous ses pieds (288 px au plus large). */
export const BORD = 146;

/** Le duel : les deux derniers face à face, aussi grands l’un que l’autre, la bombe entre eux. `bond` : elle se jette vers celui qui l’a. */
export const DUEL = { ecart: 630, y: 800, taille: 430, bond: 34 };
export const placeDuDuel = (aGauche: boolean): Place => ({ x: LARGE / 2 + (aGauche ? -DUEL.ecart : DUEL.ecart), y: DUEL.y, taille: DUEL.taille });

/** Les sautés, couchés au ras de l’écran, de part et d’autre du mot, le premier tout contre lui. `rang` : leur ordre de départ, depuis 0 ;
 * `table` : combien on était au début, pour que le dernier couché reste dans l’image. */
export const placeCouche = (rang: number, table: number): Place => {
  const x = 330 - Math.min(118, 330 / Math.max(1, Math.ceil((table - 1) / 2) - 1)) * Math.floor(rang / 2);
  return { x: rang % 2 ? LARGE - x : x, y: 974, taille: table > 8 ? 104 : 124 };
};

/** Taille des lettres sur la pancarte : elles la remplissent, et les plus larges (« MON ») se serrent entre les deux mains. */
export const LETTRES_MAX = 154;
export function tailleDesLettres(lettres: string): number {
  // Largeurs lues dans la police des titres, en part de la taille ; 332 px libres entre les deux mains.
  const large = [...lettres].reduce((s, l) => s + (({ W: 1, M: 0.95, I: 0.46, O: 0.73, Q: 0.75, X: 0.72 } as Record<string, number>)[l] ?? 0.7), 0);
  return Math.min(LETTRES_MAX, Math.floor(332 / large));
}

/** Taille du mot tapé, sur sa carte : de 88 px à 42 px pour 25 lettres. Les mots les plus larges du dictionnaire y tiennent (« COGNITIVOCOMPORTEMENTAUX »). */
export const tailleDuMot = (longueur: number): number => (longueur <= 9 ? 88 : longueur <= 12 ? 72 : longueur <= 15 ? 60 : 42);

/** Pourquoi le mot est refusé, en trois mots pour la télé et en une phrase pour le téléphone. */
export type Raison = "lettres" | "inconnu" | "deja_dit";
export const raisonCourte = (raison: Raison, lettres: string): string => ({ lettres: `il manque ${lettres}`, inconnu: "pas dans le dictionnaire", deja_dit: "déjà dit" })[raison];
export const raisonLongue = (raison: Raison, lettres: string): string =>
  ({ lettres: `Il manque ${lettres}, à la suite et dans cet ordre.`, inconnu: "Ce mot n’est pas dans le dictionnaire.", deja_dit: "Ce mot a déjà été dit." })[raison];
