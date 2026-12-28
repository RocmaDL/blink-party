// Le pari au téléphone : quel écran montrer, combien miser, quoi dire. Fonctions pures (testées avec `node --test`), sans
// React. Les gains et la série viennent du contrat partagé avec le serveur (`packages/shared/src/paris.ts`).

import type { BaremePari, ChoixPari, EtatPrive, EtatPublic, MonPari, PariPrive, ResultatPari } from "@blink/shared";
import { pluriel, signe } from "../lib/format.ts";

/** Le temps de lire le résultat ; l’écran d’attente revient ensuite tout seul. */
export const DUREE_RESULTAT_MS = 3000;

// ---------- Quel écran ----------

/** `pari` : choisir. `mise` : c’est parti, regarde la télé. `attente` : l’écran d’attente habituel. */
export type EcranPari = "pari" | "mise" | "resultat" | "attente";

/**
 * Le pari sur le dé du joueur actif, ou null. L’état de tous et le mien arrivent séparément : tant qu’ils ne parlent pas du
 * même joueur, il n’y a rien à montrer.
 */
export function pariAffichable(etat: EtatPublic, prive: EtatPrive): PariPrive | null {
  const p = prive.pari;
  return p && etat.phase === "tour_joueur" && etat.joueurActifId === p.surJoueurId && p.surJoueurId !== prive.joueurId ? p : null;
}

/** `rouvert` : « Changer de pari », ou parier après avoir passé. `resultatVu` : ses trois secondes sont passées. */
export function ecranDuPari(p: PariPrive, { rouvert, resultatVu }: { rouvert: boolean; resultatVu: boolean }): EcranPari {
  if (p.resultat) return resultatVu ? "attente" : "resultat";
  if (p.ouvert && (rouvert || (!p.mien && !p.passe))) return "pari";
  return p.mien ? "mise" : "attente";
}

/** Le téléphone attend une réponse : c’est là qu’il vibre. Ni après un pari ou une passe, ni en pause. */
export function parisAttendus(etat: EtatPublic, p: PariPrive | null): boolean {
  return !!p?.ouvert && !p.mien && !p.passe && !etat.pause;
}

/** Le dé est parti avec ma mise et le résultat n’est pas encore là : le compteur de pièces ne doit pas le dire. */
export const pariEnJeu = (p: PariPrive | null): boolean => !!p && !p.ouvert && p.mien !== null && p.resultat === null;

// ---------- La mise ----------

export const RACCOURCIS_MISE = [5, 10] as const;

export interface ReglageMise {
  /** La mise voulue. Elle peut dépasser mes pièces du moment : elle revient quand j’en regagne. */
  mise: number;
  /** Le dé sur lequel je mise tout. Au suivant, `mise` reprend. */
  toutSur: string | null;
}

export const MISE_DE_DEPART: ReglageMise = { mise: RACCOURCIS_MISE[0], toutSur: null };

/** La mise à l’écran pour ce dé. Sans aucune pièce, 1 : elle est offerte. */
export function miseAffichee(r: ReglageMise, de: string, pieces: number): number {
  if (pieces <= 0) return 1;
  return r.toutSur === de ? pieces : Math.min(Math.max(1, r.mise), pieces);
}

export const reglerMise = (mise: number, pieces: number): ReglageMise => ({ mise: Math.max(1, Math.min(mise, pieces)), toutSur: null });

/** Appui long : le premier pas de plus après `APPUI_LONG_MS`, puis un toutes les `REPETITION_MS`. */
export const APPUI_LONG_MS = 400;
export const REPETITION_MS = 110;
const PAS_LENTS = 6;

/** La mise suivante. `rang` : 0 pour un simple appui, puis 1, 2, 3… tant que le doigt reste posé ; vite, de 5 en 5. */
export function pasDeMise(mise: number, sens: 1 | -1, rang: number): number {
  if (rang <= PAS_LENTS) return mise + sens;
  return sens > 0 ? Math.floor(mise / 5) * 5 + 5 : Math.ceil(mise / 5) * 5 - 5;
}

/** Le presque sûr demande une tranche entière, et de vraies pièces. */
export const surPossible = (mise: number, pieces: number, b: BaremePari): boolean => pieces > 0 && mise >= b.surTranche;

// ---------- Les mots ----------

export const LIBELLE_PARI: Record<ChoixPari, string> = { sur: "2 ou plus", petit: "1, 2, 3", grand: "4, 5, 6", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6" };

/** « Tu as misé 5 pièces sur 4, 5, 6 », « Tu as misé 1 pièce sur le 4 ». */
export function phraseMise(m: MonPari): string {
  const sur = `sur ${/^\d$/.test(m.choix) ? "le\u00A0" : ""}${LIBELLE_PARI[m.choix].replaceAll(" ", "\u00A0")}`;
  return m.offert ? `Ta mise offerte est ${sur}` : `Tu as misé ${pluriel(m.mise, "pièce", "pièces")} ${sur}`;
}

/** Sous le titre : ce que vaut la prochaine bonne réponse, ou combien il en faut. */
export function phraseSerie(serie: number, b: BaremePari): string {
  const manque = b.serieDes - serie;
  if (manque <= 1) return `La prochaine rapporte ${signe(b.serieBonus)}`;
  return `${serie > 0 ? "Encore " : ""}${manque} d’affilée pour ${signe(b.serieBonus)}`;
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
  if (r.rendu) return { titre: "Dé choisi", delta: null, detail: r.offert ? "Ce pari ne compte pas" : "Ta mise t’est rendue", serie: enCours };
  if (r.gagne) return { titre: "Bien vu\u00A0!", delta: r.delta, detail: r.bonus > 0 ? `${r.delta - r.bonus} du pari, ${r.bonus} de la série` : null, serie: enCours };
  return { titre: "Raté", delta: r.delta || null, detail: r.offert ? "Ta mise était offerte, tu ne perds rien" : null, serie: "Série à zéro" };
}

/** Pour les lecteurs d’écran, dans la région annoncée du téléphone. */
export function annoncePari(p: PariPrive, ecran: EcranPari, pseudo: string): string {
  if (ecran === "pari") return `Tu peux parier sur le dé de ${pseudo}`;
  if (ecran !== "resultat" || !p.resultat) return "";
  const t = texteResultat(p.resultat, p.serie);
  const pieces = t.delta === null ? null : `${pluriel(Math.abs(t.delta), "pièce", "pièces")} de ${t.delta > 0 ? "plus" : "moins"}`;
  return [t.titre, pieces, t.detail, t.serie].filter(Boolean).join(". ").replace("!.", "!");
}
