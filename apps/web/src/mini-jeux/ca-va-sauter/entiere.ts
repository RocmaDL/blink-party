// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu.

/** Le cercle des joueurs a besoin de toute la hauteur de la télé. */
export const teleEntiere = (vue: unknown): boolean => (vue as { etape?: unknown } | null)?.etape === "jeu";
