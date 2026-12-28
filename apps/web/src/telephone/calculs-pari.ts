// Le pari du moment, sur le dé du joueur qui joue : quand le téléphone l’attend, et quoi dire du résultat. Fonctions pures
// (testées avec `node --test`), sans React. Le ticket et les paris d’avance sont dans tickets.ts.

import type { BaremePari, EtatPrive, EtatPublic, MonPari, PariPrive, ResultatPari } from "@blink/shared";
import { pluriel, signe } from "../lib/format.ts";
import { direChoix } from "./tickets.ts";

/** Le temps de lire un résultat ; il s’en va ensuite tout seul, l’onglet n’a pas bougé dessous. */
export const DUREE_RESULTAT_MS = 3500;

/**
 * Le pari sur le dé du joueur actif, ou null. L’état de tous et le mien arrivent séparément : tant qu’ils ne parlent pas du
 * même joueur, il n’y a rien à montrer.
 */
export function pariAffichable(etat: EtatPublic, prive: EtatPrive): PariPrive | null {
  const p = prive.pari;
  return p && etat.phase === "tour_joueur" && etat.joueurActifId === p.surJoueurId && p.surJoueurId !== prive.joueurId ? p : null;
}

/** J’ai déjà un ticket simple sur ce dé : le serveur n’attend plus ma réponse. */
export const dejaParieDAvance = (etat: Pick<EtatPublic, "tour">, prive: Pick<EtatPrive, "parisAvance">, p: PariPrive): boolean =>
  !!prive.parisAvance?.tickets.some((t) => t.selections.length === 1 && t.selections[0]!.tour === etat.tour && t.selections[0]!.joueurId === p.surJoueurId);

/** Le dé attend ma réponse, un instant : c’est là que le téléphone vibre. Ni après un pari ou une passe, ni en pause. */
export function parisAttendus(etat: EtatPublic, prive: Pick<EtatPrive, "parisAvance">, p: PariPrive | null): boolean {
  return !!p?.ouvert && !p.mien && !p.passe && !etat.pause && !dejaParieDAvance(etat, prive, p);
}

/** Le dé est parti avec ma mise et le résultat n’est pas encore là : le compteur de pièces ne doit pas le dire. */
export const pariEnJeu = (p: PariPrive | null): boolean => !!p && !p.ouvert && p.mien !== null && p.resultat === null;

/** Le moment où « C’est posé ! » reste vrai : jusqu’au résultat du dé en cours, puis jusqu’au tour suivant. */
export const momentDuPari = (etat: Pick<EtatPublic, "tour" | "joueurActifId"> | null, p: PariPrive | null): string =>
  `${etat?.tour}:${etat?.joueurActifId}:${p?.resultat ? "fini" : ""}`;

// ---------- Les mots ----------

/** « 5 pièces sur 4 à 6 », « 1 pièce sur le 4 ». */
export function phraseMise(m: MonPari): string {
  return m.offert ? `Ta mise offerte est sur ${direChoix(m.choix)}` : `${pluriel(m.mise, "pièce", "pièces")} sur ${direChoix(m.choix)}`;
}

/** Ce que vaut la prochaine bonne réponse, ou combien il en faut. */
export function phraseSerie(serie: number, b: BaremePari): string {
  const manque = b.serieDes - serie;
  if (manque <= 1) return `La prochaine bonne réponse rapporte ${signe(b.serieBonus)}`;
  return `${serie > 0 ? "Encore " : ""}${manque} bonnes réponses d’affilée pour ${signe(b.serieBonus)}`;
}

export interface TexteResultat {
  titre: string;
  /** Pièces gagnées ou perdues ; null quand rien n’a bougé. */
  delta: number | null;
  detail: string | null;
  /** La série, à jour ; null s’il n’y en a pas. */
  serie: string | null;
}

export function texteResultat(r: ResultatPari, serie: number): TexteResultat {
  const enCours = serie > 1 ? `${serie} d’affilée` : serie === 1 ? "1 bonne réponse" : null;
  if (r.rendu) return { titre: "Dé choisi", delta: null, detail: r.offert ? "Ce pari ne compte pas." : "Ta mise t’est rendue.", serie: enCours };
  if (r.gagne) return { titre: "Bien vu\u00A0!", delta: r.delta, detail: r.bonus > 0 ? `${r.delta - r.bonus} du pari, ${r.bonus} de la série.` : null, serie: enCours };
  return { titre: "Raté", delta: r.delta || null, detail: r.offert ? "Ta mise était offerte, tu ne perds rien." : "Bien tenté.", serie: null };
}

/** Un résultat, lu à voix haute : « Bien vu ! 8 pièces de plus. 3 d’affilée ». */
export function direResultat(t: Pick<TexteResultat, "titre" | "delta" | "detail"> & { serie?: string | null }): string {
  const pieces = t.delta === null ? null : `${pluriel(Math.abs(t.delta), "pièce", "pièces")} de ${t.delta > 0 ? "plus" : "moins"}.`;
  return [t.titre.endsWith("!") ? t.titre : `${t.titre}.`, pieces, t.detail, t.serie && `${t.serie}.`].filter(Boolean).join(" ");
}
