// À part du module, chargé en différé : l’hôte de la télé doit le savoir avant d’avoir chargé les écrans du jeu.

/** Un mème montré à la table est la vedette : il prend toute la télé. */
export function teleEntiere(vue: unknown): boolean {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "passage" || etape === "podium";
}
