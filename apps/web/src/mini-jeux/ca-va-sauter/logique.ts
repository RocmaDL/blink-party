// Logique pure de « Ça va sauter » côté écrans : la frappe, les lettres mises en valeur, le débit des messages, la place
// des joueurs autour de la bombe. Aucune règle du jeu : le serveur décide seul de ce qui est accepté.
// Tests : ../ca-va-sauter.test.ts. Aucun import à l’exécution : Node lit ce fichier tel quel.

// ---------- La frappe ----------

/** La lettre d’une touche de clavier d’ordinateur, de A à Z sans accent (« é » donne E), ou `null`. */
export function lettreDeTouche(touche: string): string | null {
  const nue = touche.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
  return /^[A-Z]$/.test(nue) ? nue : null;
}

export const ajouterLettre = (frappe: string, lettre: string, max: number): string => (frappe.length < max ? frappe + lettre : frappe);
export const effacerLettre = (frappe: string): string => frappe.slice(0, -1);

/** Les lettres de l’alphabet du jeu qui restent à employer, dans l’ordre. */
export const lettresManquantes = (alphabet: string, faites: string): string[] => [...alphabet].filter((l) => !faites.includes(l));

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

// ---------- Le cercle des joueurs, sur la télé ----------

export interface Place {
  x: number;
  y: number;
  /** Direction depuis la bombe, en degrés : 0 vers le haut, 90 vers la droite. */
  angle: number;
}

export interface Cercle {
  /** Centre de la bombe. */
  x: number;
  y: number;
  /** Demi-largeur et demi-hauteur de l’ovale où se posent les pions. */
  rx: number;
  ry: number;
}

/** L’ovale dans la zone de jeu de la télé (1728 × 972 px) : pseudos de 12 lettres sur les bords, mot et raison dessous. */
export const CERCLE: Cercle = { x: 864, y: 432, rx: 714, ry: 347 };

/** Une manche finit au temps quand plusieurs ont encore des vies : ce qui a départagé les premiers. `null` : un seul survivant. */
export function finAuTemps(vies: number[]): "vies" | "mots" | null {
  const [premier = 0, second = 0] = [...vies].sort((a, b) => b - a);
  return second === 0 ? null : premier > second ? "vies" : "mots";
}

/** Hauteur du centre de la bombe. Nombre impair : quelqu’un est juste dessous, elle monte pour laisser voir l’aiguille. */
export const hauteurBombe = (nombre: number): number => (nombre % 2 === 1 ? 405 : 456);

/**
 * Place des joueurs autour de la bombe, dans le sens des aiguilles d’une montre. Le départ est décalé d’un demi-pas :
 * jamais personne juste au-dessus de la bombe, où le mot tapé passerait devant elle.
 */
export function placesDuCercle(nombre: number, c: Cercle): Place[] {
  return Array.from({ length: nombre }, (_, i) => {
    const t = ((i + 0.5) / nombre) * 2 * Math.PI;
    const x = Math.round(c.x + Math.sin(t) * c.rx);
    const y = Math.round(c.y - Math.cos(t) * c.ry);
    return { x, y, angle: (Math.atan2(x - c.x, hauteurBombe(nombre) - y) * 180) / Math.PI };
  });
}

/** Un joueur du haut : le mot qu’il tape descend vers la mèche. */
export const enHaut = (place: { y: number }): boolean => place.y < 250;

/** Le bond de la bombe vers celui qui la reçoit, depuis le centre. En haut et en bas la place manque : le bond est plus court. */
export function bondVers(place: Place, nombre: number, c: Cercle): { x: number; y: number } {
  const dx = place.x - c.x;
  const court = enHaut(place) || Math.abs(dx) < 400;
  return { x: Math.round(dx * (court ? 0.15 : 0.27)), y: Math.abs(dx) < 60 ? 0 : Math.round(Math.min(24, Math.max(-8, (place.y - hauteurBombe(nombre)) * 0.12))) };
}

/** Entre la mèche et le milieu d’un joueur du haut : la moitié d’un pseudo de 12 lettres (132 px) et la flamme avec ses étincelles. */
export const ECART_MECHE = 225;

/** Un joueur du haut fait un pas de côté quand la mèche passe devant son nom. */
export function ecarter(place: Place, bombe: { x: number }): Place {
  const d = place.x - bombe.x;
  return enHaut(place) && Math.abs(d) < ECART_MECHE ? { ...place, x: bombe.x + (d < 0 ? -ECART_MECHE : ECART_MECHE) } : place;
}

/** Le duel : les deux derniers face à face, la bombe entre eux, les autres en bas, petits, qui regardent. */
export const DUEL = { bombe: 500, bond: 170, ecart: 590, y: 620, spectateurs: 890, pas: 118 };

/** `survivants` : la place dans le cercle des deux derniers. Le plus à gauche des deux reste à gauche. */
export function placesDuDuel(places: Place[], survivants: [number, number], c: Cercle): Place[] {
  const [a, b] = survivants;
  const gauche = (places[a]?.x ?? 0) <= (places[b]?.x ?? 0) ? a : b;
  const autres = places.map((_, i) => i).filter((i) => i !== a && i !== b);
  return places.map((_, i) => {
    if (i === a || i === b) return { x: c.x + (i === gauche ? -DUEL.ecart : DUEL.ecart), y: DUEL.y, angle: i === gauche ? -90 : 90 };
    return { x: c.x + Math.round((autres.indexOf(i) - (autres.length - 1) / 2) * DUEL.pas), y: DUEL.spectateurs, angle: 180 };
  });
}

/** Le même angle, écrit pour que l’aiguille y aille en avançant : elle tourne toujours dans le sens du jeu. */
export function angleSuivant(precedent: number, cible: number): number {
  const avance = (((cible - precedent) % 360) + 360) % 360;
  return avance < 0.5 || avance > 359.5 ? precedent : precedent + avance;
}

/** Où s’arrête l’aiguille : contre la bombe, plus loin sur les côtés, où la pancarte dépasse. */
export function rayonAiguille(angle: number): number {
  const a = (angle * Math.PI) / 180;
  return Math.round(1 / Math.hypot(Math.sin(a) / 268, Math.cos(a) / 200));
}

/**
 * Taille des lettres de la bombe : 112 px, moins pour les plus larges (« MON »), qui toucheraient les mains sur la pancarte.
 * Largeurs lues dans la police des titres, en part de la taille ; 316 px libres entre les deux mains.
 */
export function tailleDesLettres(lettres: string): number {
  const large = [...lettres].reduce((s, l) => s + (l === "W" ? 1.39 : l === "M" ? 1.26 : l === "I" ? 0.37 : 0.98), 0);
  return Math.min(112, Math.floor(314 / large));
}

/** Taille du mot tapé sur la télé : 36 px au moins, même pour 25 lettres. */
export const tailleDuMot = (longueur: number): number => (longueur <= 12 ? 56 : longueur <= 17 ? 46 : 36);

/**
 * De combien décaler un mot centré sur `x` pour qu’il reste entre 0 et `largeur`, sans couvrir la colonne de la mèche
 * (`colonne` : son milieu, pour les joueurs du haut). Largeur du mot estimée, en majuscules.
 */
export function decalageDuMot(x: number, longueur: number, largeur: number, colonne: number | null = null): number {
  const demi = (longueur * tailleDuMot(longueur) * 0.7 + 40) / 2;
  if (demi * 2 >= largeur) return largeur / 2 - x;
  let voulu = x;
  if (colonne !== null) voulu = x > colonne ? Math.max(x, colonne + DEMI_COLONNE + demi) : Math.min(x, colonne - DEMI_COLONNE - demi);
  return Math.round(Math.min(largeur - demi, Math.max(demi, voulu)) - x);
}

// ---------- La mèche ----------

/** Les quatre temps du stress. Tout suit cette seule courbe : bombe, image, son, téléphone. */
export type Temps = "calme" | "inquiet" | "panique" | "dedans";

/** `reste` : de 1, mèche entière, à 0, la flamme est dans la bombe. */
export const tempsDe = (reste: number): Temps => (reste <= 0 ? "dedans" : reste < 0.25 ? "panique" : reste <= 0.5 ? "inquiet" : "calme");

/** La peur, de 0 à 1 : presque rien au début, tout à la fin. Une bombe calme au départ rend la suite effrayante. */
export const chaleur = (reste: number): number => (1 - Math.min(1, Math.max(0, reste))) ** 1.7;

/** Taille de la bombe : elle gonfle avec la peur, depuis ses pieds. */
export const gonfle = (reste: number): number => 0.84 + 0.2 * chaleur(reste);

/** La mèche dans le dessin de la bombe (420 px) : elle monte en ondulant depuis le bouchon, là où il n’y a jamais personne. */
const PAS_MECHE = 120;
const POINTS_MECHE = Array.from({ length: PAS_MECHE + 1 }, (_, i) => {
  const u = i / PAS_MECHE;
  return { x: 210 + Math.sin(u * Math.PI * 3) * 40 * Math.min(1, u * 4), y: 58 - 280 * u };
});
const CUMUL_MECHE = POINTS_MECHE.reduce<number[]>((s, p, i) => {
  const avant = POINTS_MECHE[i - 1];
  return [...s, avant ? (s[i - 1] ?? 0) + Math.hypot(p.x - avant.x, p.y - avant.y) : 0];
}, []);
export const MECHE_TRACE = `M${POINTS_MECHE.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`;

/** Où brûle la flamme quand il reste cette part de mèche : la vitesse est la même tout du long. */
export function boutDeMeche(reste: number): { x: number; y: number } {
  const voulu = Math.min(1, Math.max(0, reste)) * (CUMUL_MECHE[PAS_MECHE] ?? 0);
  const i = Math.max(1, CUMUL_MECHE.findIndex((l) => l >= voulu));
  const [a, b] = [POINTS_MECHE[i - 1]!, POINTS_MECHE[i]!];
  const [la, lb] = [CUMUL_MECHE[i - 1]!, CUMUL_MECHE[i]!];
  const t = lb > la ? (voulu - la) / (lb - la) : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
/** Demi-largeur de la colonne où monte la mèche, flamme comprise, bombe la plus gonflée. */
export const DEMI_COLONNE = 84;

// ---------- Le son de la mèche ----------

/** Temps entre deux tics : ils se serrent sans palier. */
export const entreDeuxTics = (reste: number): number => Math.round(150 + 800 * Math.max(0, reste) ** 1.15);
/** Hauteur du tic, en hertz : il monte en même temps. */
export const hauteurDuTic = (reste: number): number => Math.round(560 + 560 * chaleur(reste));
