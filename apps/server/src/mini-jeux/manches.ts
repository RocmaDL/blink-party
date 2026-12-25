// Un mini-jeu dure au moins 5 minutes, même si tout le monde répond aussitôt : le nombre de manches s’adapte. On
// enchaîne tant que `ctx.finAuPlusTotA()` n’est pas atteinte, puis la dernière manche se joue en entier. Deux questions,
// posées au début de chaque manche : « est-ce la dernière ? » et « où en est la partie ? ».
import type { ContexteMiniJeu } from "./contrat.js";

type Temps = Pick<ContexteMiniJeu, "horloge" | "finJeuA" | "finAuPlusTotA">;

export interface DureesDeManche {
  /** La plus longue manche possible, de son début au début de la suivante (personne ne répond). */
  mancheMaxMs: number;
  /** La plus courte dernière manche possible (tout le monde répond dès qu’il le peut), révélation comprise. */
  finaleMinMs: number;
  /** La plus longue dernière manche possible. */
  finaleMaxMs: number;
}

/**
 * La manche qui commence est-elle la dernière ? Oui dès que, même jouée au plus vite, elle atteint les 5 minutes. On le
 * sait donc avant de la jouer : l’écran peut l’annoncer et la faire compter plus.
 *
 * `declaration.dureeJeuSecondes` doit laisser la place d’une manche de trop : au moins
 * 300 s + mancheMax + finaleMax − finaleMin. Sinon la finale vient trop tôt, et l’essai `duree-minimale` échoue.
 */
export function estDerniereManche(ctx: Temps, d: DureesDeManche): boolean {
  const maintenant = ctx.horloge.maintenant();
  const auPlusTot = ctx.finAuPlusTotA() ?? maintenant;
  const fin = ctx.finJeuA() ?? Number.POSITIVE_INFINITY;
  if (maintenant + d.finaleMinMs >= auPlusTot) return true;
  // Plus la place d’une manche ordinaire puis d’une finale entière : n’arrive que dans une phase raccourcie par un essai.
  return maintenant + d.mancheMaxMs + d.finaleMaxMs > fin;
}

/** La durée de jeu à déclarer (secondes) pour que la finale tienne toujours, même quand personne ne répond. */
export function dureeJeuPour(d: DureesDeManche): number {
  return Math.ceil((300_000 + d.mancheMaxMs + d.finaleMaxMs - d.finaleMinMs) / 1000);
}

/**
 * Où en est la partie, de 0 (début) à 1 (5 minutes) : pour des manches qui se corsent. Le nombre de manches change
 * d’une partie à l’autre ; le temps, non.
 */
export function avancement(ctx: Temps, debutA: number): number {
  const total = (ctx.finAuPlusTotA() ?? debutA) - debutA;
  return total <= 0 ? 1 : Math.max(0, Math.min(1, (ctx.horloge.maintenant() - debutA) / total));
}
