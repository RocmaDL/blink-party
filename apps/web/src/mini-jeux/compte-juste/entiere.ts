// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu.

/** Du pot qui s’ouvre au classement, la scène va jusqu’aux bords de l’écran : le rappel de l’entraînement ne la pousse pas. */
export const teleEntiere = (vue: unknown): boolean => {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "montre" || etape === "saisie" || etape === "revelation" || etape === "classement";
};
