// La tension de « Ça va sauter », de 0 à 1 : ce que la table ressent de la bombe, sans jamais savoir quand elle saute.
// Calcul pur, sans horloge ni hasard à lui : le jeu lui donne tout. Essais : tests/mini-jeu-ca-va-sauter.test.ts.

/** Mots trouvés en 10 s qui valent la cadence la plus folle. */
export const CADENCE_MAX = 5;
const FENETRE_MS = 10_000;

/** Cadence des mots, de 0 à 1 : combien de mots trouvés dans les 10 dernières secondes. */
export function cadence(motsA: readonly number[], maintenant: number): number {
  return Math.min(1, motsA.filter((t) => maintenant - t < FENETRE_MS).length / CADENCE_MAX);
}

/** Comment une bombe ment. Tiré au sort pour chacune : la même tension ne veut jamais dire le même temps restant. */
export interface Humeur {
  /** Sous 1, elle s’affole trop tôt ; au-dessus, elle cache son jeu. */
  courbe: number;
  /** Ce qu’elle laisse voir à mèche entièrement brûlée. */
  sommet: number;
  /** Ses sautes d’humeur : amplitude et décalage. */
  houle: number;
  phase: number;
}

export function tirerHumeur(suivant: () => number): Humeur {
  return { courbe: 0.7 + suivant() * 0.9, sommet: 0.8 + suivant() * 0.2, houle: 0.03 + suivant() * 0.05, phase: suivant() * 2 * Math.PI };
}

/**
 * @param brulee part de mèche brûlée, de 0 à 1 (ou part de la patience de la bombe chez ce joueur, si elle est plus avancée)
 * @param rythme `cadence()`
 * @param fond tension de départ : 0 à la première bombe, un peu plus à chaque élimination
 * @param t secondes depuis que la bombe est allumée, pour ses sautes d’humeur
 */
export function tension(brulee: number, rythme: number, fond: number, humeur: Humeur, t: number): number {
  const b = Math.min(1, Math.max(0, brulee));
  const monte = humeur.sommet * b ** humeur.courbe;
  const base = fond + (1 - fond) * (1 - (1 - monte) * (1 - 0.34 * rythme));
  // Deux houles de périodes sans rapport : elle ne monte jamais tout droit. Nulles au tout début, pour partir du calme.
  const houle = humeur.houle * Math.min(1, 4 * b) * (Math.sin(1.1 * t + humeur.phase) + Math.sin(0.43 * t + 2 * humeur.phase));
  return Math.round(Math.min(1, Math.max(0, base + houle)) * 100) / 100;
}
