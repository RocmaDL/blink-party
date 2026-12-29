// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu.

/** Le cercle des joueurs a besoin de toute la hauteur de la télé. */
export const teleEntiere = (vue: unknown): boolean => (vue as { etape?: unknown } | null)?.etape === "jeu";

/** L’intro a déjà l’horloge et les cordes serrées ; pendant le jeu, la bombe fait tout le bruit elle-même (son-bombe.ts). */
export const musiqueSauter = (vue: unknown): string | null => ((vue as { etape?: unknown } | null)?.etape === "intro" ? "couche_tension" : null);
