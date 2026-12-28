// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu.

/** Pendant le jeu, le bandeau du tour prend la place du nom du mini-jeu, et les mèmes tout le reste de la télé. */
export function teleEntiere(vue: unknown): boolean {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "ecriture" || etape === "passage" || etape === "coeur" || etape === "auteurs";
}
