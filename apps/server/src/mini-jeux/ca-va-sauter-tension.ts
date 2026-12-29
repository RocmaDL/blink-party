// La tension de « Ça va sauter », de 0 à 1 : ce que la table ressent de la bombe. Elle ne redescend jamais tant que la même
// bombe est en jeu. Sous la panique, la bombe chauffe : avec le temps, à chaque mot, et de plus en plus vite chez qui sèche.
// Chaude à point, elle est perdue pour tout le monde (point de non-retour) : la tension file vers 1, et l’explosion vient
// quelques secondes plus tard, un délai tiré au sort que personne ne connaît.
// Calcul pur, sans horloge ni hasard à lui : le jeu lui donne tout. Essais : tests/mini-jeu-ca-va-sauter.test.ts.
import { SAUTER_PANIQUE } from "@blink/shared";

/** Mots trouvés en 10 s qui valent la cadence la plus folle. */
export const CADENCE_MAX = 5;
const FENETRE_MS = 10_000;
/** Ce que la cadence la plus folle ajoute à une bombe froide. */
const PART_CADENCE = 0.34;
/** Avant le point de non-retour, elle s’arrête juste sous la panique. */
const SOUS_PANIQUE = SAUTER_PANIQUE - 0.01;

/** Cadence des mots, de 0 à 1 : combien de mots trouvés dans les 10 dernières secondes. */
export function cadence(motsA: readonly number[], maintenant: number): number {
  return Math.min(1, motsA.filter((t) => maintenant - t < FENETRE_MS).length / CADENCE_MAX);
}

/** Tiré au sort pour chaque bombe : deux bombes aussi chaudes ne se ressemblent pas. */
export interface Humeur {
  /** Sous 1, elle s’affole tôt ; au-dessus, elle cache son jeu. */
  courbe: number;
  /** De 1 à 1,5 : au-dessus de 1, la tension touche son maximum avant l’explosion, sans dire de combien. */
  emballement: number;
}

export function tirerHumeur(suivant: () => number): Humeur {
  return { courbe: 0.75 + suivant() * 0.5, emballement: 1 + suivant() * 0.5 };
}

/** Ce qui fait chauffer une bombe, en ms. */
export interface Combustion {
  /** Temps pour passer de 0 à 1 si tout le monde répond vite. */
  meche: number;
  /** Garder la bombe moins longtemps que ça ne la chauffe pas plus. */
  repit: number;
  /** Passé le répit, la garder ce temps-là suffit à la faire passer de 0 à 1. */
  secheresse: number;
}

/** Ce que la bombe chauffe chez un joueur qui la garde `tenue` ms : doucement, puis de plus en plus vite. */
export function chauffe(tenue: number, c: Combustion): number {
  return tenue / c.meche + (Math.max(0, tenue - c.repit) / c.secheresse) ** 1.5;
}

/** Dans combien de ms cette bombe passe le point de non-retour, si personne ne trouve de mot. */
export function avantNonRetour(chaleur: number, c: Combustion): number {
  if (chaleur >= 1) return 0;
  let [tot, tard] = [0, c.meche];
  for (let i = 0; i < 40; i++) {
    const milieu = (tot + tard) / 2;
    if (chaleur + chauffe(milieu, c) < 1) tot = milieu;
    else tard = milieu;
  }
  return tard;
}

/**
 * Avant le point de non-retour.
 * @param chaleur de 0 à 1
 * @param rythme `cadence()`
 * @param fond tension de départ : 0 à la première bombe, un peu plus à chaque élimination
 */
export function tensionMontante(chaleur: number, rythme: number, fond: number, humeur: Humeur): number {
  const base = fond + (SOUS_PANIQUE - fond) * Math.min(1, Math.max(0, chaleur)) ** humeur.courbe;
  return centieme(base + (SOUS_PANIQUE - base) * PART_CADENCE * rythme);
}

/** Après : de la panique à 1. `ecoulee` : part du délai secret déjà passée. */
export function tensionPanique(ecoulee: number, humeur: Humeur): number {
  return centieme(SAUTER_PANIQUE + (1 - SAUTER_PANIQUE) * Math.min(1, Math.max(0, ecoulee) * humeur.emballement));
}

const centieme = (x: number): number => Math.round(x * 100) / 100;
