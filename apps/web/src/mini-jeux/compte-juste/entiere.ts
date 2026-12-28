// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu.

/** Pendant le jeu, le bandeau du tour prend la place du nom du mini-jeu : le pot garde toute sa hauteur. */
export const teleEntiere = (vue: unknown): boolean => {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "montre" || etape === "saisie" || etape === "revelation" || etape === "classement";
};
