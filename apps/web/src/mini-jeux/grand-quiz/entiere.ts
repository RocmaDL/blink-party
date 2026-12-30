// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu (et la carte).

/** Du premier thème au classement, l’équipe est debout jusqu’au bas de l’écran : le rappel de l’entraînement se range dans la marge. */
export const teleEntiere = (vue: unknown): boolean => {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "annonce" || etape === "question" || etape === "revelation" || etape === "resultats";
};
