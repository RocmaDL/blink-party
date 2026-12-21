// Séquence des Blinks filants sur la télé (lot P3), calée sur l’horloge du serveur : fonctions pures, testées.
// Durées du serveur : `apps/server/src/moteur/reglages.ts` (`bonusIntroMs`, `bonusParCategorieMs`, `tirageMs`) et
// `REVELATION_GAGNANT_MS` (`fin-moteur.ts`), instant où le serveur ajoute le +1 Blink au compteur du gagnant.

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

/** Nombre de marches visibles pendant le podium (de la 3e vers la 1re), au plus `nbTop`. */
export function marchesVisibles(dansPodiumMs: number, nbTop: number): number {
  return Math.min(nbTop, 1 + Math.floor(Math.max(0, dansPodiumMs) / FILANTS_PAS_PODIUM_MS));
}
