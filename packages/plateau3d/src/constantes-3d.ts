import * as THREE from "three";

/**
 * Palette officielle « Ciel de poche » issue de DESIGN.md et 06-plateau-et-cases.md.
 * Règle stricte : le jaune #FFD23F est réservé uniquement au Blink.
 */
export const COULEURS_DA = {
  outremer: "#14206E",
  nuit: "#0E1652",
  rue: "#080D3A",
  releve: "#1C2A86",
  trait: "#6D78C8",
  lampe: "#FFF3D6",
  brume: "#B9C2F0",
  blink: "#FFD23F",
  argent: "#DCE3FF",
  caseBleue: "#3F86FF",
  caseBleueClair: "#A9C9FF",
  store: "#FF6B4A",
  storeClair: "#FFB4A3",
  boutique: "#33D69F",
  boutiqueClair: "#A6F0D4",
  chaos: "#FF6FD8",
  volBlink: "#6A4BD6",
  cadeau: "#B9C2F0",
  /** Couleurs du décor « Le Potager de Saturne » (06-plateau-et-cases.md). */
  decorAmbre: "#E9A35C",
  decorTerre: "#C96F45",
  decorBraise: "#B8563A",
  decorPousse: "#33D69F",
  decorAllee: "#2A3794",
  /** Couleur de navette allumée (bleu ciel, sans jamais utiliser de jaune). */
  navetteActive: "#7AB4FF",
} as const;

/** Durées d’animation en millisecondes issues de 08-motion-et-feedback.md. */
export const DUREES_MS = {
  pasPion: 180,
  pulseCasePassage: 200,
  pulseCaseArret: 360,
  pieces: 900,
  blinkAcheteTotal: 2400,
  blinkDeplaceTotal: 1600,
  blinkVoleTotal: 1400,
  clinOeilBlink: 470,
  clinFermeture: 90,
  clinTenue: 120,
  clinOuverture: 260,
  clignementPion: 150,
} as const;

/** Taille du plateau normalisé [0..1] dans l’espace monde 3D. */
export const TAILLE_PLATEAU = 18;

/** Rayon standard d’une case et d’une case Blink active (calibrés pour la lisibilité à 3 m). */
export const RAYON_CASE = 0.9;
export const RAYON_CASE_BLINK = 1.12;

/** Échelle monde des pions, assez grande pour les détacher nettement des cases à l’écran. */
export const ECHELLE_PION_BASE = 5;
/** Les décalages de la rosace ont été réglés pour une échelle de 3 : on les agrandit avec les pions. */
const FACTEUR_ROSACE = ECHELLE_PION_BASE / 3;
export const ECHELLE_BLINK_BASE = 1.32;

/** Hauteur des cases, des pions et du Blink au-dessus du plan du plateau. */
export const HAUTEUR_CASE = 0.14;
export const HAUTEUR_PION_BASE = 1.1;
export const HAUTEUR_BLINK_REPOS = 1.65;

/** Position et champ de vision recalibrés pour garder le plateau et les étiquettes dans la zone sûre. */
export const CAMERA_POSITION: readonly [number, number, number] = [0, 23.4, 13.5];
export const CAMERA_CIBLE: readonly [number, number, number] = [0, 0.2, -1.9];
export const CAMERA_FOV = 41;

/** Convertit des coordonnées normalisées [0..1] du plateau en position monde [x, y, z]. */
export function versPositionMonde(x: number, y: number, hauteur = 0): THREE.Vector3 {
  return new THREE.Vector3((x - 0.5) * TAILLE_PLATEAU, hauteur, (y - 0.5) * TAILLE_PLATEAU);
}

/** Variante sans allocation pour les boucles `useFrame`. */
export function ecrirePositionMonde(cible: THREE.Vector3, x: number, y: number, hauteur = 0): THREE.Vector3 {
  return cible.set((x - 0.5) * TAILLE_PLATEAU, hauteur, (y - 0.5) * TAILLE_PLATEAU);
}

export interface DecalageRosace {
  dx: number;
  dz: number;
  echelle: number;
}

/** Écrit le décalage en rosace dans un objet existant sans allocation (conforme à 05-joueurs.md). */
export function ecrireDecalageRosace(cible: DecalageRosace, index: number, total: number): DecalageRosace {
  ecrireDecalageRosaceBrut(cible, index, total);
  cible.dx *= FACTEUR_ROSACE;
  cible.dz *= FACTEUR_ROSACE;
  return cible;
}

function ecrireDecalageRosaceBrut(cible: DecalageRosace, index: number, total: number): DecalageRosace {
  if (total <= 1) {
    cible.dx = 0;
    cible.dz = -0.1;
    cible.echelle = 1;
    return cible;
  }
  if (total === 2) {
    const signe = index === 0 ? -1 : 1;
    cible.dx = signe * 1.35;
    cible.dz = -0.12;
    cible.echelle = 0.92;
    return cible;
  }
  if (total === 3) {
    // En arc : (-46, -16), (0, -50), (46, -16) dans 05-joueurs.md
    if (index === 0) {
      cible.dx = -1.9;
      cible.dz = -0.55;
    } else if (index === 1) {
      cible.dx = 0;
      cible.dz = -1.05;
    } else {
      cible.dx = 1.9;
      cible.dz = -0.55;
    }
    cible.echelle = 0.85;
    return cible;
  }
  // 4 à 8 pions : couronne à 70 % de taille comme dans 05-joueurs.md
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / total;
  const rayon = 1.45;
  cible.dx = Math.cos(angle) * rayon;
  cible.dz = Math.sin(angle) * rayon - 0.1;
  cible.echelle = 0.7;
  return cible;
}

/** Calcule le décalage en rosace sur une case selon le nombre de pions présents. */
export function decalageRosace(index: number, total: number): DecalageRosace {
  return ecrireDecalageRosace({ dx: 0, dz: 0, echelle: 1 }, index, total);
}
