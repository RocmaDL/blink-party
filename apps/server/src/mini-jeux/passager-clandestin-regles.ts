// Règles pures de « Passager clandestin » : aucune horloge, aucun hasard, aucune E/S.
import { PC_MOT_MAX } from "@blink/shared";
import type { IdJoueur } from "./contrat.js";

/** Minuscules, sans accents, espaces ni tirets ; un `s` ou `x` final en moins si la longueur reste ≥ 2. */
export function normaliser(mot: string): string {
  const m = mot.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\s-]+/g, "");
  return m.length > 2 && /[sx]$/.test(m) ? m.slice(0, -1) : m;
}

/** Proposition de dernière chance : 1 à PC_MOT_MAX caractères, au moins une lettre, espaces intérieurs permis (« sac à dos »). */
export function validerProposition(saisie: unknown): { mot: string } | { erreur: string } {
  if (typeof saisie !== "string") return { erreur: "Écris un mot." };
  const mot = saisie.trim();
  if (mot.length < 1 || mot.length > PC_MOT_MAX) return { erreur: `Un mot de 1 à ${PC_MOT_MAX} caractères.` };
  if (!/\p{L}/u.test(mot)) return { erreur: "Écris un mot avec des lettres." };
  return { mot };
}

/** Indice : un seul mot, jamais le mot secret lui-même (comparaison normalisée). */
export function validerIndice(saisie: unknown, motSecret: string | null): { mot: string } | { erreur: string } {
  const v = validerProposition(saisie);
  if ("erreur" in v) return v;
  const { mot } = v;
  if (/\s/.test(mot)) return { erreur: "Un seul mot, sans espace." };
  if (motSecret !== null && normaliser(mot) === normaliser(motSecret)) return { erreur: "Ton indice ne peut pas être le mot lui-même." };
  return { mot };
}

/** `tetes` : les joueurs qui ont le plus de voix (vide sans aucun vote). `elimine` : le seul en tête, sinon null. */
export function depouiller(votes: ReadonlyMap<IdJoueur, IdJoueur>): { voix: Map<IdJoueur, number>; tetes: IdJoueur[]; elimine: IdJoueur | null } {
  const voix = new Map<IdJoueur, number>();
  for (const cible of votes.values()) voix.set(cible, (voix.get(cible) ?? 0) + 1);
  const max = Math.max(0, ...voix.values());
  const tetes = [...voix].filter(([, n]) => n === max).map(([id]) => id);
  return { voix, tetes, elimine: tetes.length === 1 ? (tetes[0] as IdJoueur) : null };
}
