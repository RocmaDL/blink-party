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

/** Têtes des épingles d’une révélation : celles qui se couvriraient s’écartent de côté, leur pied reste au bon endroit. */
export function eventail(pieds: readonly { x: number; y: number }[], taille: number): number[] {
  const tetes: { x: number; y: number }[] = [];
  return pieds.map((p) => {
    for (let i = 0; ; i++) {
      const dx = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 === 1 ? 1 : -1) * taille * 0.95;
      const x = p.x + dx;
      if (i < 16 && tetes.some((t) => Math.abs(t.x - x) < taille * 0.9 && Math.abs(t.y - p.y) < taille * 0.9)) continue;
      tetes.push({ x, y: p.y });
      return dx;
    }
  });
}
