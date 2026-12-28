// Le ticket de pari : on pose un choix par dé, comme un jeton ; un seul choix est un pari simple, plusieurs font un combiné.
// Fonctions pures (testées avec `node --test`), sans React. Cotes et plafonds : `packages/shared/src/paris.ts`, les mêmes
// que le serveur.

import {
  allongeSerie,
  coteSelection,
  gainPari,
  gainTicket,
  GAIN_COMBINE_MAX,
  MISE_COMBINE_MAX,
  SELECTIONS_MAX,
  type ActionJoueur,
  type BaremePari,
  type ChoixPari,
  type DeAVenir,
  type EtatPublic,
  type ParisAvancePrive,
  type PariPrive,
  type SelectionPari,
  type TicketPari,
} from "@blink/shared";
import { de as elision, pluriel, signe } from "../lib/format.ts";

/** Les choix proposés sur chaque dé : une chance sur deux, ou le bon chiffre. « 2 ou plus » s’ajoute sur le dé en cours seulement. */
export const CHOIX_TICKET = ["petit", "grand", "1", "2", "3", "4", "5", "6"] as const satisfies readonly ChoixPari[];

export const LIBELLE_CHOIX: Record<ChoixPari, string> = { sur: "2 ou plus", petit: "1 à 3", grand: "4 à 6", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6" };

/** Tel qu’il se dit dans une phrase : « 1 à 3 », « le 4 ». */
export const direChoix = (c: ChoixPari): string => (/^\d$/.test(c) ? `le\u00A0${c}` : LIBELLE_CHOIX[c].replaceAll(" ", "\u00A0"));

export const cleDe = (d: DeAVenir): string => `${d.tour}:${d.joueurId}`;

// ---------- Les dés sur lesquels parier ----------

export interface DePropose extends DeAVenir {
  /** C’est le dé du joueur qui joue en ce moment. */
  enCours: boolean;
}

/** Les prochains dés des autres, dans l’ordre où ils tomberont. Le dé en cours vient d’abord, tant qu’il n’est pas parti. */
export function desProposes(etat: Pick<EtatPublic, "tour" | "joueurActifId" | "phase">, pari: PariPrive | null, avance: ParisAvancePrive | undefined): DePropose[] {
  const actif = etat.phase === "tour_joueur" ? etat.joueurActifId : null;
  const enCours = (d: DeAVenir) => d.tour === etat.tour && d.joueurId === actif;
  const liste = (avance?.des ?? []).map((d) => ({ ...d, enCours: enCours(d) }));
  if (pari?.ouvert && !liste.some((d) => d.enCours)) liste.unshift({ tour: etat.tour, joueurId: pari.surJoueurId, enCours: true });
  // Le dé en cours est à nous seulement si ses paris sont ouverts : avant, la télé explique encore la règle.
  return liste.filter((d) => !d.enCours || !pari || pari.ouvert);
}

// ---------- Poser ses choix ----------

/** Mes choix, par dé (`cleDe`). */
export type Choisis = Readonly<Record<string, ChoixPari>>;

/** Pose un choix, change celui du même dé, ou le retire si c’est le même. Au cinquième dé, rien ne bouge. */
export function poser(choisis: Choisis, d: DeAVenir, choix: ChoixPari): Choisis {
  const cle = cleDe(d);
  if (choisis[cle] === choix) return Object.fromEntries(Object.entries(choisis).filter(([k]) => k !== cle));
  if (choisis[cle] === undefined && Object.keys(choisis).length >= SELECTIONS_MAX) return choisis;
  return { ...choisis, [cle]: choix };
}

/** Le ticket en préparation, dans l’ordre des dés. Un dé parti entre-temps en sort tout seul. */
export function selectionsDe(choisis: Choisis, des: readonly DeAVenir[]): SelectionPari[] {
  return des.flatMap((d) => {
    const choix = choisis[cleDe(d)];
    return choix === undefined ? [] : [{ tour: d.tour, joueurId: d.joueurId, choix }];
  });
}

export const complet = (choisis: Choisis): boolean => Object.keys(choisis).length >= SELECTIONS_MAX;

// ---------- La mise ----------

export type Jeton = 1 | 5 | 10 | "tout";
export const JETONS: readonly Jeton[] = [1, 5, 10, "tout"];

/** Au plus ce que j’ai ; un combiné s’arrête à `MISE_COMBINE_MAX`. */
export const miseMax = (pieces: number, selections: number): number => (selections > 1 ? Math.min(pieces, MISE_COMBINE_MAX) : pieces);

/** « Tout » n’existe pas pour un combiné ; un jeton plus gros que ma bourse ne se pose pas. */
export const jetonPossible = (j: Jeton, pieces: number, selections: number): boolean => (j === "tout" ? selections <= 1 && pieces > 0 : j <= miseMax(pieces, selections));

/** Pièces vraiment misées : le jeton voulu, ramené à ce qui est permis. */
export function miseDe(j: Jeton, pieces: number, selections: number): number {
  const max = miseMax(pieces, selections);
  return Math.max(1, Math.min(j === "tout" ? max : j, max));
}

export interface Ticket {
  selections: SelectionPari[];
  mise: number;
  /** Pièces gagnées en plus de la mise, si tout est juste. */
  gain: number;
  combine: boolean;
  /** Le gain est arrivé au plafond : ajouter un choix ne l’augmente plus. */
  plafonne: boolean;
  /** Zéro pièce : la mise est offerte, sur le dé en cours seulement. */
  offert: boolean;
  /** Pourquoi il ne peut pas partir, ou null. */
  refus: string | null;
  /** Ce que le bouton envoie, ou null. */
  action: Extract<ActionJoueur, { type: "parier" | "parier_avance" }> | null;
}

/**
 * Le ticket prêt à partir. Un choix seul sur le dé en cours passe par le pari du moment : il compte pour la série, il peut encore
 * se changer, et il est offert à qui n’a plus rien. Tout le reste part d’avance.
 */
export function ticket(selections: SelectionPari[], jeton: Jeton, pieces: number, des: readonly DePropose[], bareme: BaremePari | null, places: number): Ticket {
  const combine = selections.length > 1;
  const seul = combine ? undefined : selections[0];
  const enCours = !!seul && !!bareme && des.some((d) => d.enCours && cleDe(d) === cleDe(seul));
  const offert = pieces <= 0 && enCours;
  const mise = miseDe(jeton, pieces, selections.length);
  const gain = seul && enCours && bareme ? gainPari(seul.choix, mise, bareme) : gainTicket(selections, mise);
  const refus = ((): string | null => {
    if (selections.length === 0) return "Touche un choix pour commencer.";
    if (selections.some((s) => s.choix === "sur")) {
      if (!enCours) return REFUS_SUR_SEUL;
      return mise < bareme.surTranche || offert ? `Ce pari demande ${pluriel(bareme.surTranche, "pièce", "pièces")} au moins.` : null;
    }
    if (pieces <= 0 && !offert) return "Il te faut au moins une pièce pour parier d’avance.";
    return !enCours && places <= 0 ? "Tu as déjà tous tes tickets. Attends un résultat." : null;
  })();
  const action = refus !== null ? null : seul && enCours ? { type: "parier" as const, choix: seul.choix, mise } : { type: "parier_avance" as const, selections, mise };
  return { selections, mise, gain, combine, plafonne: combine && gain >= GAIN_COMBINE_MAX, offert, refus, action };
}

// ---------- « 2 ou plus » : presque sûr, presque rien ----------

/** Le serveur ne le prend que sur le dé en cours, seul (`paris-avance-moteur.ts`). */
const REFUS_SUR_SEUL = "«\u00A02 ou plus\u00A0» se joue seul, sur le dé en cours.";

/** Le bouton, à côté des autres : ce qu’il rapporte, ou pourquoi il ne se prend pas. */
export function offreSur(choisis: Choisis, d: DeAVenir, pieces: number, b: BaremePari): { possible: boolean; note: string; dit: string } {
  const dit = `rapporte 1\u00A0pièce pour ${pluriel(b.surTranche, "misée", "misées")}`;
  if (pieces < b.surTranche) return { possible: false, note: `dès ${pluriel(b.surTranche, "pièce", "pièces")}`, dit };
  if (Object.keys(choisis).some((k) => k !== cleDe(d))) return { possible: false, note: "se joue seul", dit };
  return { possible: true, note: `+1 pour ${b.surTranche}`, dit };
}

/** « ×2 », « ×6 » : ce que rend 1 pièce misée. */
export const cote = (c: ChoixPari): string => `×${coteSelection(c)}`;

/** La règle du ticket, en une phrase. */
export function phraseTicket(t: Pick<Ticket, "combine" | "selections" | "plafonne">): string {
  if (t.selections.some((s) => !allongeSerie(s.choix))) return "Presque sûr. Il garde ta série sans l’allonger.";
  if (!t.combine) return "Ajoute un autre dé pour faire un combiné.";
  return `${t.selections.length === 2 ? "Les deux doivent être justes" : "Tout doit être juste"}, sinon rien.${t.plafonne ? ` ${GAIN_COMBINE_MAX}\u00A0pièces au plus.` : ""}`;
}

// ---------- Mes tickets en cours ----------

export type EtatSelection = TicketPari["selections"][number]["etat"];

/** Un mot pour chaque état : la couleur ne le dit jamais seule. */
export const MOT_ETAT: Record<EtatSelection, string> = { attente: "à venir", juste: "juste", faux: "raté", annule: "annulé" };

/** Où en est un ticket : « Encore 2 dés », « Perdu ». Un dé annulé ne compte plus. */
export function phraseEtatTicket(t: Pick<TicketPari, "selections">): string {
  if (t.selections.some((s) => s.etat === "faux")) return "Raté";
  const restent = t.selections.filter((s) => s.etat === "attente").length;
  const justes = t.selections.filter((s) => s.etat === "juste").length;
  if (restent === 0) return "Tout est juste";
  return justes > 0 ? `${justes > 1 ? `${justes}\u00A0justes` : "1\u00A0juste"}, encore ${pluriel(restent, "dé", "dés")}` : `Encore ${pluriel(restent, "dé", "dés")}`;
}

export type Regle = ParisAvancePrive["derniers"][number];

/** Le résultat d’un ticket d’avance : festif quand il passe, sans dramatiser quand il rate. */
export function texteRegle(r: Regle): { titre: string; delta: number | null; detail: string } {
  if (r.rendu) return { titre: "Pari annulé", delta: null, detail: "Le dé n’a pas eu lieu, ta mise revient." };
  if (r.gagne) return { titre: r.combine ? "Combiné gagné\u00A0!" : "Bien vu\u00A0!", delta: r.delta, detail: r.combine ? "Tout était juste." : "Tu l’avais dit d’avance." };
  return { titre: r.combine ? "Combiné raté" : "Raté", delta: null, detail: "Ta mise est partie. Bien tenté." };
}

/** « Le dé de Léa », « Le dé d’Inès ». */
export const nomDuDe = (pseudo: string): string => `Le dé ${elision(pseudo)}${pseudo}`;

/** Pour les lecteurs d’écran : « 1 à 3, multiplie par 2 ». */
export const etiquetteChoix = (c: ChoixPari, pseudo: string, pose: boolean): string => `${nomDuDe(pseudo)}, ${direChoix(c)}, rend ${coteSelection(c)}\u00A0fois la mise${pose ? ", posé" : ""}`;

/** Mise et gain d’un ticket, pour une phrase : « 5 pièces, +20 si c’est juste ». */
export const phraseMiseGain = (mise: number, gain: number): string => `${pluriel(mise, "pièce", "pièces")}, ${signe(gain)} si c’est juste`;
