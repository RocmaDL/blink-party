// Règles pures du « Passager clandestin » : aucune horloge, aucun hasard, aucune E/S.

import { PC_MOT_MAX, type IdJoueur, type RolePassager } from "@blink/shared";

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

export function validerIndice(saisie: unknown, motSecret: string | null): { mot: string } | { erreur: string } {
  const v = validerProposition(saisie);
  if ("erreur" in v) return v;
  const { mot } = v;
  if (/\s/.test(mot)) return { erreur: "Un seul mot, sans espace." };
  if (motSecret !== null && normaliser(mot) === normaliser(motSecret)) return { erreur: "Ton indice ne peut pas être le mot lui-même." };
  return { mot };
}

/** `elimine` vaut null s’il n’y a aucun vote ou une égalité en tête. */
export function depouiller(votes: ReadonlyMap<IdJoueur, IdJoueur>): { voix: Map<IdJoueur, number>; elimine: IdJoueur | null } {
  const voix = new Map<IdJoueur, number>();
  for (const cible of votes.values()) voix.set(cible, (voix.get(cible) ?? 0) + 1);
  const max = Math.max(0, ...voix.values());
  const tetes = [...voix].filter(([, n]) => n === max);
  return { voix, elimine: tetes.length === 1 ? tetes[0]![0] : null };
}

export interface EtatFinal {
  ids: IdJoueur[];
  passager: IdJoueur;
  gagnant: RolePassager;
  /** Manche d’élimination ; absent (ou 0) = encore en jeu. */
  elimineManche: Map<IdJoueur, number>;
  votesJustes: Map<IdJoueur, number>;
  votesRecus: Map<IdJoueur, number>;
}

/** Classement complet sans ex æquo (spec §7). */
export function classer(e: EtatFinal): IdJoueur[] {
  const n = (m: Map<IdJoueur, number>, id: IdJoueur) => m.get(id) ?? 0;
  // Encore en jeu = manche 0 : on le range après toute manche réelle.
  const tard = (id: IdJoueur) => n(e.elimineManche, id) || Infinity;
  const equipage = e.ids.filter((id) => id !== e.passager);
  const ordre = (a: IdJoueur, b: IdJoueur) => (a < b ? -1 : a > b ? 1 : 0);
  // Comparaison explicite : Infinity - Infinity donnerait NaN.
  const plusTard = (a: IdJoueur, b: IdJoueur) => (tard(a) === tard(b) ? 0 : tard(a) > tard(b) ? -1 : 1);
  if (e.gagnant === "passager") {
    equipage.sort((a, b) => plusTard(a, b) || n(e.votesRecus, a) - n(e.votesRecus, b) || ordre(a, b));
    return [e.passager, ...equipage];
  }
  equipage.sort((a, b) => n(e.votesJustes, b) - n(e.votesJustes, a) || plusTard(a, b) || ordre(a, b));
  return [...equipage, e.passager];
}
