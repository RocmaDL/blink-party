// « Une notion, un moment » : une astuce dite quand elle sert, deux fois au plus dans la partie. La phrase entière d’abord,
// son rappel ensuite, puis plus rien. Les textes sont ceux que la voix prononce (`notion.<id>` et `notion.<id>.rappel` de
// @blink/shared, voix.json), fabriqués à partir de outils/voix/repliques.json.
// Une seule astuce par lot d’événements : la seconde attend sa prochaine occasion. Le serveur émet l’événement `notion` ; la
// télé (Godot) l’affiche pendant `dureeMs` puis l’acquitte. `attendreTele` allonge d’autant l’attente de l’étape en cours.
import { VOIX, dureeVoixMs } from "@blink/shared";
import type { Partie } from "./partie.js";

export interface TexteNotion {
  /** Texte complet, à la première rencontre. */
  texte: string;
  /** Rappel, à la seconde. */
  rappel: string;
}

/** Phrase entière, puis rappel : jamais trois fois. */
export const PASSAGES_MAX = 2;

/** Silence laissé après la voix. */
const APRES_VOIX_MS = 400;

/** Lire une phrase que personne ne dit : 2 s + 0,35 s par mot, comme les événements et les présentations. */
const LECTURE_BASE_MS = 2000;
const LECTURE_PAR_MOT_MS = 350;
const LECTURE_MAX_MS = 7000;

/** Espace insécable avant « : ; ? ! » : les répliques sont écrites pour la voix, sans typographie. */
export function typo(texte: string): string {
  return texte.replace(/ ([:;?!])/g, "\u00A0$1");
}

function replique(id: string): string {
  const voix = VOIX[id];
  if (!voix) throw new Error(`Réplique absente de voix.json : ${id}`);
  return typo(voix.texte);
}

const IDS = [
  "blink", "citerne", "station", "objets", "navette", "chaos", "rattrapage", "tournesol", "serre", "pousse", "lunette", "pie", "cueillette", "duel",
  "crepuscule", "paris", "blinks_filants",
] as const;

export const NOTIONS: Record<string, TexteNotion> = Object.fromEntries(
  IDS.map((id) => [id, { texte: replique(`notion.${id}`), rappel: replique(`notion.${id}.rappel`) }]),
);

/** Temps d’une phrase à la télé : celui de sa voix et `apresMs` ; sans voix, le temps de la lire. */
export function dureeRepliqueMs(idVoix: string, texte: string, apresMs = APRES_VOIX_MS): number {
  const voix = dureeVoixMs(idVoix);
  if (voix !== null) return voix + apresMs;
  const mots = texte.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(LECTURE_MAX_MS, LECTURE_BASE_MS + LECTURE_PAR_MOT_MS * mots);
}

/**
 * Combien de fois cette astuce est déjà passée. `notionsVues` la contient une fois par passage : dans un instantané d’avant
 * cette règle, elle y était une seule fois, il lui reste donc son rappel.
 */
export function passages(p: Partie, id: string): number {
  return (p.s.notionsVues ?? []).filter((n) => n === id).length;
}

/** Compte un passage sans rien afficher : l’annonce d’une nouveauté vient de dire la même chose. */
export function noterPassage(p: Partie, id: string): void {
  (p.s.notionsVues ??= []).push(id);
}

/** Réunit deux registres (retour à une sauvegarde) : chaque astuce garde son plus grand nombre de passages. */
export function reunirPassages(a: readonly string[] = [], b: readonly string[] = []): string[] {
  const enPlus = [...b];
  for (const id of a) {
    const i = enPlus.indexOf(id);
    if (i >= 0) enPlus.splice(i, 1);
  }
  return [...a, ...enPlus];
}

/**
 * Présente l’astuce : émet l’événement `notion`, compte le passage et allonge l’attente de la télé du lot. Renvoie sa durée
 * (ms), ou 0 si rien n’est émis : astuce inconnue, déjà passée deux fois, ou une autre déjà dite dans ce lot d’événements.
 */
export function presenterNotion(p: Partie, id: string): number {
  const definition = NOTIONS[id];
  const deja = passages(p, id);
  if (!definition || deja >= PASSAGES_MAX || p.notionLot !== null) return 0;
  const premiere = deja === 0;
  const texte = premiere ? definition.texte : definition.rappel;
  const dureeMs = dureeRepliqueMs(premiere ? `notion.${id}` : `notion.${id}.rappel`, texte);
  const evenementId = p.evenement({ type: "notion", notion: id, texte, premiere, dureeMs });
  noterPassage(p, id);
  p.s.notionEnCours = { notion: id, texte, premiere };
  p.notionLot = { dureeMs, ids: [evenementId] };
  p.signaler();
  return dureeMs;
}

/** Ancien nom, encore appelé par paris-moteur.ts. */
export { presenterNotion as presenterNotionSiNouvelle };
