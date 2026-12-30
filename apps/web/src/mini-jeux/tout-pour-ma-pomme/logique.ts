// « Tout pour ma pomme », ce qui se décide sans écran : les mots des deux boutons et du bilan, les cloches déjà levées.
// Fonctions pures, testées dans ../tout-pour-ma-pomme.test.ts. Le serveur seul compte les pièces.

import type { ChoixPomme, IdJoueur, MainPomme, VueTelePomme, VueTelephonePomme } from "@blink/shared";
import type { Regard } from "../../da";
import { pluriel } from "../../lib/format";

export type VueJeu = Extract<VueTelephonePomme, { etape: "jeu" }>;
export type VueJeuTele = Extract<VueTelePomme, { etape: "jeu" }>;
type NomDe = (id: IdJoueur) => string;

export const enPieces = (n: number): string => pluriel(n, "pièce", "pièces");

// ---------- Les mots ----------

/** Ce que l’œil montre : deux phrases courtes, du même poids. */
export const MON_CHOIX: Record<ChoixPomme, string> = { partage: "Tu partages.", rafle: "Tu rafles." };

/** Ce qu’on lit à côté d’un pseudo, une fois la cloche levée. */
export const gesteDe = (main: Pick<MainPomme, "choix" | "aChoisi">): string => (!main.aChoisi ? "n’a rien choisi" : main.choix === "rafle" ? "a raflé" : "a partagé");

export interface OptionPomme {
  valeur: ChoixPomme;
  nom: string;
  /** Ce que ce geste rapporte, en une ligne. */
  detail: string;
}

/** Les deux boutons du choix, avec les vrais montants de ce coffre. */
export const optionsChoix = (v: Pick<VueJeu, "coffre" | "part">): [OptionPomme, OptionPomme] => [
  { valeur: "partage", nom: "Partager", detail: `Si tous partagent\u00a0: ${enPieces(v.part)} chacun` },
  { valeur: "rafle", nom: "Rafler", detail: `Seul à rafler\u00a0: tu prends les ${enPieces(v.coffre)}` },
];

/** La règle, toujours sous les deux boutons : ce qui arrive aux voleurs trop nombreux. */
export const rappelVoleurs = (mise: number): string => `À plusieurs à rafler\u00a0: ${enPieces(mise)} de moins chacun, et le coffre va à ceux qui partagent.`;

/** Les trois fins possibles d’un coffre : tout le jeu est là. À la télé, pendant l’intro, `mains` dessine la table et remplace `quand`. */
export const ISSUES: readonly { mains: readonly ChoixPomme[]; quand: string; alors: string; suite?: string }[] = [
  { mains: ["partage", "partage", "partage"], quand: "Tout le monde partage", alors: "Parts égales" },
  { mains: ["partage", "rafle", "partage"], quand: "Une seule personne rafle", alors: "Tout pour sa pomme" },
  { mains: ["rafle", "partage", "rafle"], quand: "Plusieurs personnes raflent", alors: "Perdu\u00a0!", suite: "Le coffre va aux autres" },
];

// ---------- Le bilan ----------

export interface Bilan {
  /** Le geste dévoilé, `null` sans choix de sa part. */
  choix: ChoixPomme | null;
  titre: string;
  texte: string;
}

export function bilanDe(v: VueJeu, nomDe: NomDe): Bilan {
  const { verdict } = v;
  const mien = verdict?.mains.find((x) => x.joueurId === v.moi.joueurId);
  if (!verdict || !mien) return { choix: null, titre: "Coffre suivant", texte: "Regarde la télé." };
  const voleurs = verdict.mains.filter((x) => x.choix === "rafle");
  const tout = verdict.issue === "rafle" ? `${nomDe(voleurs[0]?.joueurId ?? "")} a tout raflé.` : null;
  if (!mien.aChoisi) return { choix: null, titre: "Pas de choix, pas de part", texte: tout ?? (v.manche.derniere ? "Ta part reste au fond du coffre." : "Ta part va dans le coffre suivant.") };
  const { choix } = mien;
  switch (verdict.issue) {
    case "partage":
      return { choix, titre: "Coffre partagé", texte: "Personne n’a raflé." };
    case "rafle":
      return choix === "rafle" ? { choix, titre: "Tout pour ta pomme\u00a0!", texte: "Personne d’autre n’a osé." } : { choix, titre: "Coffre vide", texte: tout ?? "" };
    case "voleurs":
      return choix === "rafle"
        ? { choix, titre: "Trop de voleurs\u00a0!", texte: `Vous étiez ${voleurs.length} à rafler.${v.gain === 0 ? " Tu\u00a0n’avais rien à perdre." : ""}` }
        : { choix, titre: voleurs.length === verdict.mains.length - 1 ? "Le coffre est pour toi" : "Le coffre est pour les honnêtes", texte: `Ils étaient ${voleurs.length} à rafler.` };
    case "personne":
      return { choix, titre: "Tout le monde a raflé\u00a0!", texte: `Le coffre se referme.${v.gain === 0 ? " Tu\u00a0n’avais rien à perdre." : ""}` };
  }
}

// ---------- La tête qu’ils font ----------

/** La tête de chacun, sa cloche levée. Seul à rafler, il jubile et les autres sont déçus ; à plusieurs, c’est l’inverse. Qui n’a rien choisi dort. */
export function humeurs(mains: readonly MainPomme[]): Map<IdJoueur, Regard> {
  const seul = mains.filter((x) => x.choix === "rafle").length === 1;
  return new Map(mains.map(({ joueurId, choix, aChoisi }): [IdJoueur, Regard] => [joueurId, !aChoisi ? "dort" : choix === "rafle" ? (seul ? "malin" : "decu") : seul ? "decu" : "clin"]));
}

// ---------- Télé de secours : lever les cloches ----------

/** Les mains déjà ouvertes, à l’heure du serveur. `restant` : part du temps qui reste, de 1 à 0. */
export const mainsOuvertes = (mains: readonly MainPomme[], restant: number, dureeMs: number): MainPomme[] => mains.filter((x) => x.leveeMs <= (1 - restant) * dureeMs);
