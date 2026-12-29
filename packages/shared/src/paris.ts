// Paris sur le dé des autres (docs/superpowers/specs/2026-12-23-paris-sur-le-de.md) : les types du protocole, et le calcul
// des gains, le même au téléphone (avant de parier) et au serveur (quand le dé s’arrête).
import type { IdJoueur } from "./protocole.js";

/** Presque sûr (« 2 ou plus »), une chance sur deux (« 1, 2, 3 » ou « 4, 5, 6 »), ou le bon chiffre. */
export const CHOIX_PARI = ["sur", "petit", "grand", "1", "2", "3", "4", "5", "6"] as const;
export type ChoixPari = (typeof CHOIX_PARI)[number];

/** Gains et série, lus dans reglages.json (`paris`) et envoyés au téléphone. */
export interface BaremePari {
  /** Presque sûr : 1 pièce gagnée par tranche de tant de pièces misées. C’est aussi sa mise minimale. */
  surTranche: number;
  /** Une chance sur deux : gain pour 1 pièce misée. */
  moitieFois: number;
  /** Le bon chiffre : gain pour 1 pièce misée. */
  chiffreFois: number;
  /** À partir de combien de bonnes réponses d’affilée chaque nouvelle rapporte `serieBonus`. */
  serieDes: number;
  serieBonus: number;
}

export interface MonPari {
  choix: ChoixPari;
  /** Pièces misées ; 1 quand la mise est offerte. */
  mise: number;
  /** Zéro pièce : la mise de 1 est offerte, une erreur ne coûte rien. */
  offert?: true;
}

export interface ResultatPari extends MonPari {
  /** Dé choisi par le joueur : mise rendue, série gardée (`delta` 0, `gagne` faux). */
  rendu?: true;
  gagne: boolean;
  /** Pièces gagnées (bonus de série compris) ou perdues. */
  delta: number;
  /** Part de `delta` due à la série, 0 sinon. */
  bonus: number;
}

/** Le pari d’un joueur sur le dé du joueur actif (`EtatPrive.pari`). Absent : ce joueur ne parie pas sur ce dé. */
export interface PariPrive {
  /** On peut parier, changer de pari ou passer. Faux dès que le dé part. */
  ouvert: boolean;
  /** Celui dont on parie le dé. */
  surJoueurId: IdJoueur;
  /** Bonnes réponses d’affilée, celle du résultat affiché comprise. */
  serie: number;
  bareme: BaremePari;
  mien: MonPari | null;
  /** A dit « Je passe » pour ce dé. */
  passe: boolean;
  /** Envoyé une fois le dé arrêté à la télé, gardé jusqu’au joueur suivant. */
  resultat: ResultatPari | null;
}

export function pariGagnant(choix: ChoixPari, face: number): boolean {
  if (choix === "sur") return face >= 2;
  if (choix === "petit") return face <= 3;
  if (choix === "grand") return face >= 4;
  return face === Number(choix);
}

/** Ce que rapporte une bonne réponse, sans le bonus de série. */
export function gainPari(choix: ChoixPari, mise: number, b: BaremePari): number {
  if (choix === "sur") return Math.floor(mise / b.surTranche);
  return mise * (choix === "petit" || choix === "grand" ? b.moitieFois : b.chiffreFois);
}

/** Le pari presque sûr garde la série sans l’allonger. */
export function allongeSerie(choix: ChoixPari): boolean {
  return choix !== "sur";
}

// ---------- Paris d’avance et combinés ----------

/** Un dé à venir : celui de ce joueur, pendant cette manche. */
export interface DeAVenir {
  tour: number;
  joueurId: IdJoueur;
}

export interface SelectionPari extends DeAVenir {
  choix: ChoixPari;
}

export const SELECTIONS_MAX = 4;
/** Combiné : mise et gain plafonnés, pour qu’une soirée ne se joue pas sur un seul ticket. */
export const MISE_COMBINE_MAX = 10;
export const GAIN_COMBINE_MAX = 80;
/** Tickets d’avance en cours au plus, par joueur. */
export const TICKETS_MAX = 6;

/** Ce que rend un ticket gagnant, mise comprise, pour 1 pièce misée : 2 (une chance sur deux), 6 (le bon chiffre). « Sur » n’entre pas dans un ticket d’avance. */
export function coteSelection(choix: ChoixPari): number {
  return choix === "petit" || choix === "grand" ? 2 : choix === "sur" ? 1 : 6;
}

/** Gain net d’un ticket d’avance s’il passe (la mise revient en plus). */
export function gainTicket(selections: readonly { choix: ChoixPari }[], mise: number): number {
  const brut = mise * selections.reduce((c, s) => c * coteSelection(s.choix), 1) - mise;
  return selections.length > 1 ? Math.min(GAIN_COMBINE_MAX, brut) : brut;
}

export interface TicketPari {
  id: string;
  mise: number;
  /** Gain net s’il passe. */
  gain: number;
  /** `etat` : `attente` tant que le dé n’est pas parti. `annule` : le dé n’a pas eu lieu, la sélection ne compte plus. */
  selections: (SelectionPari & { etat: "attente" | "juste" | "faux" | "annule" })[];
  /** Aucun dé du ticket n’est parti. */
  annulable: boolean;
}

/** `EtatPrive.parisAvance`. */
export interface ParisAvancePrive {
  /** Les prochains dés des autres, dans l’ordre où ils tomberont (cette manche, puis la suivante). */
  des: DeAVenir[];
  tickets: TicketPari[];
  /** Tickets réglés depuis peu, du plus récent au plus ancien (4 au plus). */
  derniers: { id: string; gagne: boolean; rendu?: true; delta: number; combine: boolean }[];
  /** Pièces déjà jouées sur le dé qui roule à la télé : encore dans la bourse, mais plus à miser. Absent : aucune. */
  engage?: number;
}
