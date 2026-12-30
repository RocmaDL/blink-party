// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu.

/** La bombe et sa file ont besoin de toute la hauteur de la télé. À l’essai, la scène se tasse sous « Entraînement ». */
export const teleEntiere = (vue: unknown): boolean => {
  const v = vue as { etape?: unknown; entrainement?: unknown } | null;
  return v?.etape === "jeu" && v.entrainement !== true;
};

/** L’intro a déjà l’horloge et les cordes serrées ; pendant le jeu, la bombe fait tout le bruit elle-même (son-bombe.ts). */
export const musiqueSauter = (vue: unknown): string | null => ((vue as { etape?: unknown } | null)?.etape === "intro" ? "couche_tension" : null);
