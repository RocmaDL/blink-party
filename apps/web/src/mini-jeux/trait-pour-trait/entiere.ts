// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu.

/** Le mot est tout en haut : à l’essai, il descend d’une ligne pour laisser la sienne au rappel de l’entraînement. */
export const teleEntiere = (vue: unknown): boolean => {
  const v = vue as { etape?: unknown; essai?: unknown } | null;
  return v?.etape === "jeu" && v.essai !== true;
};
