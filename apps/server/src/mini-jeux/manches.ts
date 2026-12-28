// Un mini-jeu a un nombre de manches fixe et court (`declaration.manches`), et chaque manche prend son temps : au moins 60 s pour
// une action laissée au joueur, et elle s’arrête dès que tout le monde a répondu (Rocma, 28/12/2026). Une seule manche à
// l’entraînement (`ctx.entrainement`).
import type { ContexteMiniJeu } from "./contrat.js";

/** Temps laissé, au moins, pour une action de joueur. */
export const ACTION_MIN_MS = 60_000;

/** La manche `numero` (la première est la 1) est-elle la dernière ? */
export function derniereManche(ctx: Pick<ContexteMiniJeu, "manches">, numero: number): boolean {
  return numero >= ctx.manches;
}

/** Où en est le jeu au début de cette manche, de 0 (première) à 1 (dernière) : pour des manches qui se corsent. */
export function avancementManche(ctx: Pick<ContexteMiniJeu, "manches">, numero: number): number {
  return ctx.manches <= 1 ? 0 : Math.max(0, Math.min(1, (numero - 1) / (ctx.manches - 1)));
}

/** `dureeJeuSecondes` à déclarer : toutes les manches au plus long, et 10 s de marge. */
export function dureeJeuManches(manches: number, mancheMaxMs: number): number {
  return Math.ceil((manches * mancheMaxMs) / 1000) + 10;
}
