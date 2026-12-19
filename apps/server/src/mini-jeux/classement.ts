// Classement complet sans ex æquo à partir de scores (utilisé par `ctx.classer` et par les tests).
import type { IdJoueur } from "./contrat.js";

/**
 * Meilleur score d’abord. `departage(a, b)` < 0 : `a` passe devant `b`. À défaut (ou si 0), l’ordre de `participants`.
 * Un joueur absent de `scores` est classé derrière tous ceux qui en ont un.
 */
export function classerParScores(
  participants: readonly IdJoueur[],
  scores: ReadonlyMap<IdJoueur, number>,
  departage?: (a: IdJoueur, b: IdJoueur) => number,
): IdJoueur[] {
  const rang = new Map(participants.map((id, i) => [id, i]));
  return [...participants].sort((a, b) => {
    const sa = scores.get(a) ?? Number.NEGATIVE_INFINITY;
    const sb = scores.get(b) ?? Number.NEGATIVE_INFINITY;
    if (sa !== sb) return sb > sa ? 1 : -1;
    const d = departage ? departage(a, b) : 0;
    return Number.isFinite(d) && d !== 0 ? d : (rang.get(a) ?? 0) - (rang.get(b) ?? 0);
  });
}
