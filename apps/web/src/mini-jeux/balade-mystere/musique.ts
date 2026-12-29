// La musique de « Balade ministère » : elle accompagne l’attente et la carte, et se tait sous le son de la rue filmée.

/** Le thème du plateau, la nuit : célesta et verre frotté. */
export const MUSIQUE_BALADE = "musique_plateau+couche_observatoire";

/** `null` pendant une balade : la vidéo a son propre son. Muette par réglage de la partie, elle a la musique. */
export function musiqueBalade(vue: unknown): string | null {
  const v = vue as { etape?: unknown; mode?: unknown; son?: unknown } | null;
  return v?.etape === "jeu" && v.mode === "devinette" && v.son !== false ? null : MUSIQUE_BALADE;
}
