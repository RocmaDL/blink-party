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

/** Taille de la bombe : elle gonfle avec la tension, depuis ses pieds, et prend toute la place dans la panique. */
export const gonfle = (tension: number): number => Math.round((0.86 + 0.18 * borner(tension) + 0.1 * folieDe(tension)) * 1000) / 1000;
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

// ---------- Le cercle des joueurs, sur la télé ----------

export interface Place {
  x: number;
  y: number;
  /** Direction depuis la bombe, en degrés : 0 vers le haut, 90 vers la droite. */
  angle: number;
}

/** Le milieu et les demi-axes de l’ovale où se posent les pions, dans la zone de jeu de la télé (1728 × 972), sous le bandeau. */
export const CERCLE = { x: 864, y: 555, rx: 714, ry: 325 };
/** Le centre de la bombe, au repos : au-dessus du mot tapé, qui a toujours la même place. */
export const BOMBE = { x: 864, y: 418 };
/** Le bandeau « Au tour de… » finit ici. */
export const HAUT = 120;
/** Le mot tapé : un cartouche fixe, sous la bombe. L’œil sait où lire, même quand tout tremble. */
export const MOT = { haut: 648, bas: 728, large: 880 };

const angleVers = (x: number, y: number): number => (Math.atan2(x - BOMBE.x, BOMBE.y - y) * 180) / Math.PI;

/**
 * Place des joueurs autour de la bombe, dans le sens des aiguilles d’une montre. Le départ est décalé d’un demi-pas :
 * jamais personne juste au-dessus de la bombe, sous le bandeau. L’ovale est écarté vers les côtés : personne sur le mot tapé.
 */
export function placesDuCercle(nombre: number): Place[] {
  return Array.from({ length: nombre }, (_, i) => {
    const t = ((i + 0.5) / nombre) * 2 * Math.PI;
    const x = Math.round(CERCLE.x + Math.sign(Math.sin(t)) * Math.sqrt(Math.abs(Math.sin(t))) * CERCLE.rx);
    const y = Math.round(CERCLE.y - Math.cos(t) * CERCLE.ry);
    return { x, y, angle: angleVers(x, y) };
  });
}

/** Le duel : les deux derniers face à face, la bombe entre eux, les autres en bas, petits, qui regardent. */
export const DUEL = { bond: 150, ecart: 590, y: 540, spectateurs: 890, pas: 118 };

/** `survivants` : la place dans le cercle des deux derniers. Le plus à gauche des deux reste à gauche. */
export function placesDuDuel(places: Place[], survivants: [number, number]): Place[] {
  const [a, b] = survivants;
  const gauche = (places[a]?.x ?? 0) <= (places[b]?.x ?? 0) ? a : b;
  const autres = places.map((_, i) => i).filter((i) => i !== a && i !== b);
  return places.map((_, i) => {
    if (i === a || i === b) return { x: CERCLE.x + (i === gauche ? -DUEL.ecart : DUEL.ecart), y: DUEL.y, angle: i === gauche ? -90 : 90 };
    return { x: CERCLE.x + Math.round((autres.indexOf(i) - (autres.length - 1) / 2) * DUEL.pas), y: DUEL.spectateurs, angle: 180 };
  });
}

/** Le bond de la bombe vers celui qui la reçoit, depuis le centre. */
export function bondVers(place: Place): { x: number; y: number } {
  const dx = place.x - BOMBE.x;
  // Vers un joueur du haut, un bond trop long passerait devant son nom.
  return { x: Math.round(dx * (place.y < 380 ? 0.06 : 0.15)), y: Math.round(Math.min(6, Math.max(-6, (place.y - BOMBE.y) * 0.03))) };
}

/** Le bas d’un pion est à cette distance sous le point où il est posé ; il grandit vers le haut. */
export const PIED = 38;

/** Le gros plan de la panique : de combien grandit le joueur visé, sans toucher ni le bandeau ni le mot tapé. */
export function grosPlan(place: Place, pion: number): number {
  const pied = place.y + PIED;
  const sousLeBandeau = (pied - HAUT - 14) / pion;
  const aCote = ((Math.abs(place.x - CERCLE.x) - MOT.large / 2 - 8) * 2) / pion;
  const dessous = pied > MOT.haut ? (pied - MOT.bas - 8) / pion : Infinity;
  return Math.round(Math.max(1, Math.min(1.8, sousLeBandeau, Math.max(aCote, dessous))) * 100) / 100;
}

/** Le même angle, écrit pour que l’aiguille y aille en avançant : elle tourne toujours dans le sens du jeu. */
export function angleSuivant(precedent: number, cible: number): number {
  const avance = (((cible - precedent) % 360) + 360) % 360;
  return avance < 0.5 || avance > 359.5 ? precedent : precedent + avance;
}

/** Où s’arrête l’aiguille : contre la bombe, plus loin sur les côtés, où la pancarte dépasse. */
export function rayonAiguille(angle: number): number {
  const a = (angle * Math.PI) / 180;
  return Math.round(1 / Math.hypot(Math.sin(a) / 262, Math.cos(a) / 178));
}

/**
 * Taille des lettres de la bombe : 112 px, moins pour les plus larges (« MON »), qui toucheraient les mains sur la pancarte.
 * Largeurs lues dans la police des titres, en part de la taille ; 316 px libres entre les deux mains.
 */
export function tailleDesLettres(lettres: string): number {
  const large = [...lettres].reduce((s, l) => s + (l === "W" ? 1.39 : l === "M" ? 1.26 : l === "I" ? 0.37 : 0.98), 0);
  return Math.min(112, Math.floor(314 / large));
}

/** Taille du mot tapé, dans son cartouche : de 72 px à 46 px pour 25 lettres, toujours plus que le plancher de la télé. */
export const tailleDuMot = (longueur: number): number => (longueur <= 12 ? 72 : longueur <= 17 ? 58 : 46);

/** Pourquoi le mot est refusé, en trois mots pour la télé et en une phrase pour le téléphone. */
export type Raison = "lettres" | "inconnu" | "deja_dit";
export const raisonCourte = (raison: Raison, lettres: string): string => ({ lettres: `il manque ${lettres}`, inconnu: "pas dans le dictionnaire", deja_dit: "déjà dit" })[raison];
export const raisonLongue = (raison: Raison, lettres: string): string =>
  ({ lettres: `Il manque ${lettres}, à la suite et dans cet ordre.`, inconnu: "Ce mot n’est pas dans le dictionnaire.", deja_dit: "Ce mot a déjà été dit." })[raison];
