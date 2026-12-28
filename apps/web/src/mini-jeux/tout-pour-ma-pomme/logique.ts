// « Tout pour ma pomme », ce qui se décide sans écran : les mots des promesses et des choix, le bilan d’une manche, les
// cloches déjà levées. Fonctions pures, testées dans ../tout-pour-ma-pomme.test.ts. Le serveur seul compte les pièces.

import type { ChoixPomme, CoupPomme, IdJoueur, ManchePomme, PromessePomme, VerdictPomme, VueTelePomme, VueTelephonePomme } from "@blink/shared";
import { signe } from "../../lib/format";

export type VueJeu = Extract<VueTelephonePomme, { etape: "jeu" }>;
export type VueJeuTele = Extract<VueTelePomme, { etape: "jeu" }>;
type NomDe = (id: IdJoueur) => string;

const NB = "\u00a0";

// ---------- Les mots ----------

export const PROMESSES: readonly { valeur: PromessePomme; bouton: string; rappel: string; annonce: string }[] = [
  { valeur: "partage", bouton: "Je partage", rappel: "Partage promis.", annonce: "dit partager" },
  { valeur: "rafle", bouton: "Je rafle", rappel: "Rafle promise.", annonce: "dit rafler" },
  { valeur: "mystere", bouton: "Mystère", rappel: "Tu n’as rien promis.", annonce: "mystère" },
];
export const promesseDe = (valeur: PromessePomme) => PROMESSES.find((p) => p.valeur === valeur)!;

/** Ce que rapporte une promesse, si elle est tenue. Le montant change à chaque manche : il vient toujours du serveur. */
export const primeDe = (v: Pick<VueJeu, "primes">, promesse: PromessePomme | null): number => (promesse === null || promesse === "mystere" ? 0 : v.primes[promesse]);

export const COUPS: Record<CoupPomme, { nom: string; texte: string }> = {
  fuite: { nom: "Fuite", texte: "On verra combien de mains visent le coffre." },
  silence: { nom: "Silence", texte: "Pas de promesse, et plus un mot à table." },
  double: { nom: "Coffre double", texte: "Deux fois plus de pièces que d’habitude." },
};

/** Ce que cette manche a de particulier, à annoncer. Le dernier coffre est toujours double. */
export const coupDe = (m: ManchePomme): { nom: string; texte: string } | null => (m.coup ? COUPS[m.coup] : m.derniere ? COUPS.double : null);

/** Ce que l’œil montre : deux phrases courtes, du même poids. */
export const MON_CHOIX: Record<ChoixPomme, string> = { partage: "Tu partages.", rafle: "Tu rafles." };

/** « Léa », « Léa et Tom », « Léa, Tom et Inès ». */
export function enumerer(noms: readonly string[]): string {
  return noms.length < 2 ? (noms[0] ?? "") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
}

/** Ceux qui partagent mon coffre, sans moi. */
export const autresDuCoffre = (v: VueJeu): IdJoueur[] => (v.groupes[v.groupe]?.membres ?? []).filter((id) => id !== v.moi.joueurId);

export interface OptionChoixPomme {
  valeur: ChoixPomme;
  nom: string;
  /** Ce que ce choix rapporte, et à quelle condition. */
  detail: string;
  /** Quand il ne rapporte rien. */
  risque: string;
}

/** Les trois fins possibles d’un coffre : tout le jeu est là. Montrées à la télé pendant l’intro. */
export const ISSUES: readonly { mains: readonly ChoixPomme[]; quand: string; alors: string }[] = [
  { mains: ["partage"], quand: "Tout le monde partage", alors: "Une part chacun" },
  { mains: ["rafle"], quand: "Une seule main rafle", alors: "Elle prend tout le coffre" },
  { mains: ["rafle", "rafle"], quand: "Plusieurs mains raflent", alors: "Rien pour elles, moitié aux autres" },
];

/** Les deux boutons du choix. À deux, on nomme l’autre : c’est lui qu’on regarde dans les yeux. */
export function optionsChoix(v: VueJeu, nomDe: NomDe): [OptionChoixPomme, OptionChoixPomme] {
  const autres = autresDuCoffre(v);
  const seul = autres.length === 1 ? nomDe(autres[0]!) : null;
  return [
    { valeur: "partage", nom: "Partager", detail: `${signe(v.siTousPartagent)} si ${seul ? `${seul} partage aussi` : "tout le monde partage"}`, risque: seul ? `Rien si ${seul} rafle` : "Rien si une seule main rafle" },
    { valeur: "rafle", nom: "Rafler", detail: `${signe(v.siSeulARafler)} si ${seul ? `${seul} partage` : "personne d’autre ne rafle"}`, risque: seul ? `Rien si ${seul} rafle aussi` : "Rien si une autre main rafle" },
  ];
}

// ---------- Le bilan ----------

export interface Bilan {
  /** Pièces gagnées pour avoir tenu parole, déjà comptées dans le gain. */
  prime: number;
  /** Le geste dévoilé, `null` sans choix de sa part. */
  choix: ChoixPomme | null;
  titre: string;
  texte: string;
  /** `null` : rien promis, ou promesse « mystère ». */
  tenue: boolean | null;
}

export function bilanDe(v: VueJeu, nomDe: NomDe): Bilan {
  const moi = v.moi.joueurId;
  const verdict = v.verdicts.find((x) => x.membres.includes(moi));
  const mien = verdict?.devoiles.find((d) => d.joueurId === moi);
  if (!verdict || !mien) return { choix: null, prime: 0, titre: "Coffre suivant", texte: "Regarde la télé.", tenue: null };
  if (v.monChoix === null && v.maPromesse === null) return { choix: null, prime: 0, titre: "Pas de choix, pas de part", texte: `Tu n’as pas choisi${NB}: ta part va dans le prochain coffre.`, tenue: null };
  const autres = verdict.membres.filter((id) => id !== moi);
  const mains = verdict.devoiles.filter((d) => d.choix === "rafle");
  const { tenue, choix } = mien;
  const prime = tenue ? primeDe(v, mien.promesse) : 0;
  if (verdict.issue === "partage") {
    return { choix, prime, titre: "Coffre partagé", texte: autres.length === 1 ? `${nomDe(autres[0]!)} partage aussi. Une part chacun.` : "Personne n’a raflé. La confiance, ça rapporte.", tenue };
  }
  if (verdict.issue === "rafle") {
    if (mien.choix === "rafle") return { choix, prime, titre: `Tout pour ta pomme${NB}!`, texte: autres.length === 1 ? `${nomDe(autres[0]!)} te faisait confiance.` : "Personne d’autre n’a osé.", tenue };
    return { choix, prime, titre: "Coffre vide", texte: mains[0] ? `${nomDe(mains[0].joueurId)} a tout raflé.` : "Tout est parti.", tenue };
  }
  return { choix, prime, titre: `Bagarre${NB}!`, texte: `${mains.length} mains se sont cognées. ${mien.choix === "rafle" ? "Le coffre t’échappe." : "Tu ramasses ta part."}`, tenue };
}

// ---------- Télé de secours : lever les cloches ----------

/** Rythme de la révélation (consignes du jeu) : un temps de suspense, puis une cloche après l’autre. */
const AVANT_PREMIERE_MS = 1800;
const PAR_CLOCHE_MS = 1200;
/** Temps gardé à la fin pour lire le résultat. */
const APRES_DERNIERE_MS = 900;

/** Nombre de cloches levées. `restant` : part du temps qui reste, de 1 à 0. Aucune au début, toutes avant la fin. */
export function clochesLevees(total: number, restant: number, dureeMs: number): number {
  if (total <= 0) return 0;
  const ecoule = (1 - restant) * dureeMs;
  const avant = Math.min(AVANT_PREMIERE_MS, dureeMs * 0.35);
  const pas = Math.min(PAR_CLOCHE_MS, Math.max(0, dureeMs - avant - APRES_DERNIERE_MS) / Math.max(1, total - 1));
  if (ecoule < avant) return 0;
  return pas === 0 ? total : Math.min(total, 1 + Math.floor((ecoule - avant) / pas));
}

/** Les cloches de tous les coffres, dans l’ordre où elles se lèvent : coffre par coffre. */
export const ordreDesCloches = (verdicts: readonly VerdictPomme[]) => verdicts.flatMap((x) => x.devoiles);

/** Le titre d’un coffre ouvert, à la télé. */
export function titreVerdict(x: VerdictPomme, nomDe: NomDe): string {
  const mains = x.devoiles.filter((d) => d.choix === "rafle");
  if (x.issue === "partage") return "Coffre partagé";
  if (x.issue === "rafle") return `${mains[0] ? nomDe(mains[0].joueurId) : "Quelqu’un"} rafle tout`;
  return `${mains.length} mains, zéro coffre`;
}
