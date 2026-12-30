// L’épingle du joueur, de l’écran au serveur. Elle se montre tout de suite et part un instant plus tard : le temps de savoir si
// c’était un double appui (qui zoome, et ne pose rien), et de ne pas envoyer dix messages à qui tapote la carte.

import type { PositionBalade } from "@blink/shared";

/** Un peu plus long que le double appui (lib/gestes-carte.ts). */
export const DELAI_ENVOI_MS = 320;
/** Quand la fin est si proche, l’épingle part sans attendre. */
const FIN_IMMINENTE_MS = 1_500;

export interface Expediteur {
  /** L’épingle a bougé. `reste` : millisecondes avant la fin de la manche. */
  poser: (p: PositionBalade, reste: number) => void;
  /** Envoie tout de suite ce qui attendait encore. */
  vider: () => void;
  /** L’appui était le premier d’un double : rien ne part. */
  oublier: () => void;
}

export function creerExpediteur(envoyer: (p: PositionBalade) => void): Expediteur {
  let attente: { p: PositionBalade; minuteur: ReturnType<typeof setTimeout> } | null = null;
  const oublier = (): void => {
    if (attente) clearTimeout(attente.minuteur);
    attente = null;
  };
  const vider = (): void => {
    const p = attente?.p;
    oublier();
    if (p) envoyer(p);
  };
  return {
    poser(p, reste) {
      oublier();
      if (reste < FIN_IMMINENTE_MS) envoyer(p);
      else attente = { p, minuteur: setTimeout(vider, DELAI_ENVOI_MS) };
    },
    vider,
    oublier,
  };
}

/** Le serveur garde quatre décimales (11 m) : deux positions sont la même si elles s’arrondissent pareil. */
export function memePosition(a: PositionBalade | null, b: PositionBalade | null): boolean {
  if (!a || !b) return a === b;
  return Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lon - b.lon) < 1e-4;
}

/** Les places à essayer autour de la place naturelle, en tailles de tête, de la plus proche à la plus loin : jamais plus bas. */
const PLACES = Array.from({ length: 5 }, (_, j) => Array.from({ length: 33 }, (_, i) => ({ x: (i - 16) / 2, y: 0 - j / 2 }))).flat().sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

/**
 * Têtes des épingles d’une révélation : celles qui se couvriraient s’écartent de côté ou montent, et restent dans le cadre. Rend le
 * décalage de chacune ; son pied, lui, ne bouge pas. `prises` : ce qu’aucune tête ne doit cacher.
 */
export function eventail(tetes: readonly Tete[], prises: readonly Tete[] = [], largeur = Infinity): { x: number; y: number }[] {
  const occupe = [...prises];
  return tetes.map(({ x, y, taille }) => {
    const libre = PLACES.find((p) => {
      const [cx, cy] = [x + p.x * taille, y + p.y * taille];
      return cx >= taille / 2 && cx <= largeur - taille / 2 && cy >= taille / 2 && occupe.every((o) => Math.hypot(o.x - cx, o.y - cy) >= ((o.taille + taille) / 2) * 0.92);
    }) ?? { x: 0, y: 0 };
    const ecart = { x: libre.x * taille, y: libre.y * taille };
    occupe.push({ x: x + ecart.x, y: y + ecart.y, taille });
    return ecart;
  });
}

/** Des points le long d’un trait, assez serrés pour qu’aucun nom de la carte ne passe entre deux : barré, il ne se lit plus. */
export function jalons(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number }[] {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 24);
  return Array.from({ length: n }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));
}

/** Un rond : son centre et son diamètre, en pixels. */
export interface Tete {
  x: number;
  y: number;
  taille: number;
}
