// La roue des mini-jeux à la télé : des calculs purs. Le serveur a déjà tiré, la roue ne fait que s’arrêter au bon endroit.
//
// Quatre temps : elle recule d’un rien, part à fond, ralentit, puis bute sur le dernier clou. Le bec de la Pie plie, le clou
// passe, et la roue tombe dans le bon quartier. La caméra s’approche pendant qu’elle ralentit.
import { dureeMs } from "@blink/shared";

export const ROTATION_MS = dureeMs("roue_mini_jeu");
/** Arrivée plus tard que cela après le début (télé rechargée) : le résultat, sans rien rejouer. */
const TARD_MS = 1_500;
/** Tours complets avant de se poser. */
const TOURS = 4;
/** Élan pris à reculons, en degrés. */
const RECUL = 9;
/** Un clou touche le bec de tant de degrés avant le sommet à autant après. */
export const CONTACT = 3.5;

/** Fin de chaque temps, en part de la durée. */
const ELAN = 0.07;
export const BUTE = 0.68;
export const LACHE = 0.87;

/** Combien de temps la roue tourne (ms) pour être posée à `arretA` ; 0 : elle montre tout de suite le résultat. */
export function dureeRotationMs(arretA: number | null, maintenant: number): number {
  if (arretA === null) return 0;
  const reste = arretA - maintenant;
  return reste < ROTATION_MS - TARD_MS ? 0 : Math.min(reste, ROTATION_MS);
}

/** Angle (degrés) où le quartier `index` sur `n` est en haut, sous le bec. */
export function angleArret(index: number, n: number): number {
  return TOURS * 360 - (index * 360) / n;
}

const borne = (x: number) => Math.min(1, Math.max(0, x));
/** De 0 à 1, sans à-coup aux deux bouts. */
const doux = (x: number) => x * x * (3 - 2 * x);

/** Angle de la roue à la part `u` de sa course (0 à 1). */
export function angleRoue(u: number, index: number, n: number): number {
  const arret = angleArret(index, n);
  const clou = arret - 180 / n; // le clou entre l’avant-dernier quartier et le bon est au sommet
  if (u <= 0) return 0;
  if (u < ELAN) return -RECUL * doux(u / ELAN);
  if (u < BUTE) {
    const x = (u - ELAN) / (BUTE - ELAN);
    return -RECUL + (clou - CONTACT + RECUL) * (1 - (1 - x) ** 2.6);
  }
  if (u < LACHE) return clou - CONTACT + 2 * CONTACT * doux((u - BUTE) / (LACHE - BUTE));
  if (u >= 1) return arret;
  // Elle tombe dans le quartier, dépasse un peu, revient.
  const x = (u - LACHE) / (1 - LACHE);
  return arret - (180 / n - CONTACT) * Math.exp(-4.5 * x) * Math.cos(2.1 * Math.PI * x) * (1 - x * x);
}

/** Position du clou le plus proche par rapport au bec, en degrés : négative avant le sommet, positive après. */
export function ecartClou(angle: number, n: number): number {
  const pas = 360 / n;
  const reste = (((angle + pas / 2) % pas) + pas) % pas;
  return reste > pas / 2 ? reste - pas : reste;
}

/** Combien de clous sont passés sous le bec depuis le départ. */
export function clousPasses(angle: number, n: number): number {
  return Math.floor((angle + 180 / n) / (360 / n));
}

/** Approche de la caméra, de 0 (toute la roue) à 1 (le quartier en grand). */
export function approche(u: number): number {
  return doux(borne((u - 0.42) / 0.36));
}

/** Au-delà de huit jeux, les quartiers se resserrent : noms et personnages rétrécissent d’autant. */
export function echelleQuartier(n: number): number {
  return n <= 8 ? 1 : Math.tan(Math.PI / n) / Math.tan(Math.PI / 8);
}
