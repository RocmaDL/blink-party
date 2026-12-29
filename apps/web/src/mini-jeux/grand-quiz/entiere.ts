// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu (et la carte).

/** Pendant le jeu, le bandeau du tour prend la place du nom du mini-jeu : la carte et les quatre réponses ont la hauteur. */
export const teleEntiere = (vue: unknown): boolean => {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "annonce" || etape === "question" || etape === "revelation" || etape === "resultats";
};
