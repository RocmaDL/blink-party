// Séquence des Blinks filants sur la télé (lot P3), calée sur l’horloge du serveur : fonctions pures, testées.
// Durées du serveur : `apps/server/src/moteur/reglages.ts` (`bonusIntroMs`, `bonusParCategorieMs`, `tirageMs`) et
// `REVELATION_GAGNANT_MS` (`fin-moteur.ts`), instant où le serveur ajoute le +1 Blink au compteur du gagnant.

import type { Evenement } from "@blink/shared";

export const FILANTS_INTRO_MS = 4000;
export const FILANTS_PAR_CATEGORIE_MS = 15_000;
export const FILANTS_TIRAGE_MS = 8000;
/** Dans une catégorie : la règle seule, puis le podium des trois premiers, puis le gagnant. */
export const FILANTS_PODIUM_MS = 6000;
export const FILANTS_GAGNANT_MS = 11_000;
/** Écart entre l’apparition de deux marches du podium (3e, puis 2e, puis 1er). */
export const FILANTS_PAS_PODIUM_MS = 1200;

export type MomentFilant = "intro" | "regle" | "podium" | "gagnant";

export interface EtapeFilant {
  moment: MomentFilant;
  /** Catégorie en cours (0 pendant l’introduction). */
  index: number;
  /** Temps écoulé dans le moment (ms). */
  dansMoment: number;
}

/** Durée totale de la phase côté serveur. */
export function dureeFilantsMs(nbCategories: number, tirage: boolean): number {
  return FILANTS_INTRO_MS + nbCategories * FILANTS_PAR_CATEGORIE_MS + (tirage ? FILANTS_TIRAGE_MS : 0);
}

/** Étape à afficher `ecouleMs` après le début de la phase. Après la dernière catégorie (tirage), on reste sur son gagnant. */
export function etapeFilants(ecouleMs: number, nbCategories: number): EtapeFilant {
  const t = Math.max(0, ecouleMs);
  if (nbCategories === 0 || t < FILANTS_INTRO_MS) return { moment: "intro", index: 0, dansMoment: t };
  const apres = t - FILANTS_INTRO_MS;
  const index = Math.min(nbCategories - 1, Math.floor(apres / FILANTS_PAR_CATEGORIE_MS));
  const dans = apres - index * FILANTS_PAR_CATEGORIE_MS;
  if (dans >= FILANTS_GAGNANT_MS) return { moment: "gagnant", index, dansMoment: dans - FILANTS_GAGNANT_MS };
  if (dans >= FILANTS_PODIUM_MS) return { moment: "podium", index, dansMoment: dans - FILANTS_PODIUM_MS };
  return { moment: "regle", index, dansMoment: dans };
}

/**
 * Pourquoi chaque Blink filant va à son gagnant, par catégorie : le serveur l’écrit dans la scène `blink_filant`. Il ne va pas
 * toujours au premier : qui en a déjà un laisse la place au suivant. Vide après un rechargement de la télé.
 */
export function phrasesFilants(evenements: readonly Evenement[]): Map<string, string> {
  const phrases = new Map<string, string>();
  for (const e of evenements) {
    if (e.type !== "scene" || e.nom !== "blink_filant") continue;
    const { categorie, phrase } = e.donnees ?? {};
    if (typeof categorie === "string" && typeof phrase === "string") phrases.set(categorie, phrase);
  }
  return phrases;
}

/** Nombre de marches visibles pendant le podium (de la 3e vers la 1re), au plus `nbTop`. */
export function marchesVisibles(dansPodiumMs: number, nbTop: number): number {
  return Math.min(nbTop, 1 + Math.floor(Math.max(0, dansPodiumMs) / FILANTS_PAS_PODIUM_MS));
}

/**
 * La remise des Blinks filants se joue en 3D dans le lieu du podium. À allumer quand sa scène est dans l’export de
 * `public/plateau` : avant, la télé montrerait un plateau sans rien raconter.
 */
export const FILANTS_EN_3D: boolean = true;

/**
 * Écrans de fin que Godot joue lui-même : la page n’en garde que le texte pour lecteurs d’écran, sans aucun son. Godot absent ou
 * en erreur, elle les affiche. `filants3D` : pour les tests.
 */
export function finJoueeParLePlateau(ecran: string, plateauPret: boolean, filants3D: boolean = FILANTS_EN_3D): boolean {
  return plateauPret && (ecran === "podium" || (ecran === "filants" && filants3D));
}

/**
 * La roue des mini-jeux tourne en 3D au milieu du plateau. À allumer quand sa scène est dans l’export de `public/plateau`.
 * Sans Godot, la page montre la sienne (`tele/RoueMiniJeu.tsx`).
 */
export const ROUE_EN_3D: boolean = true;

/** Deux écrans que Godot joue l’un après l’autre au même endroit : ni rideau ni son de passage entre eux. */
export function memeLieu(avant: string, apres: string, plateauPret: boolean): boolean {
  if (finJoueeParLePlateau(avant, plateauPret) && finJoueeParLePlateau(apres, plateauPret)) return true;
  const surLePlateau = (ecran: string) => ecran === "jeu" || (ecran === "clin" && ROUE_EN_3D);
  return plateauPret && surLePlateau(avant) && surLePlateau(apres);
}
