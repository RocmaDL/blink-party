// Classement complet sans ex æquo à partir de scores (utilisé par `ctx.classer` et par les tests), et ce que l’écran final
// en dit.
import type { IssueMiniJeu } from "@blink/shared";
import type { IdJoueur } from "./contrat.js";
import { Alea, deriverGraine } from "../moteur/alea.js";

/** Dernier recours du départage : un tirage au sort par tour. L’ordre d’arrivée avantagerait toujours le même joueur. */
export function tirageAuSort(participants: readonly IdJoueur[], graine: number): IdJoueur[] {
  return new Alea(deriverGraine(graine, 2000)).melanger(participants);
}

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

/**
 * Ce que l’écran final doit dire (`issue` dans la vue des résultats, prop `issue` du composant `Classement`) :
 * personne n’est couronné quand personne n’a marqué, et la règle de départage s’affiche si deux joueurs ont marqué autant.
 * Deux joueurs qui n’ont rien marqué ne comptent pas : l’écran n’explique pas un partage de la dernière place à zéro.
 *
 * @param _nombre nombre de joueurs classés. Plus lu depuis que les joueurs sans score ne comptent pas ; gardé pour les jeux qui le donnent.
 * @param textes `regle` : la règle de départage ; `personne` : la phrase quand personne n’a marqué.
 * @param nul score de qui n’a rien fait. `-Infinity` si seule l’absence de `scores` compte (le score le plus haut est 0).
 */
export function issueDuClassement(scores: ReadonlyMap<IdJoueur, number>, _nombre: number, textes: { regle: string; personne: string }, nul = 0): IssueMiniJeu {
  const marques = [...scores.values()].filter((v) => v > nul);
  if (marques.length === 0) return { gagnant: false, departage: textes.personne };
  return { gagnant: true, departage: new Set(marques).size < marques.length ? textes.regle : null };
}
