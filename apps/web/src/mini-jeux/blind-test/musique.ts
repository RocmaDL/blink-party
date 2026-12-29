// La musique de « Blind test » : seulement là où il n’y a rien à deviner. Pendant l’annonce et l’extrait, la page se tait.

export function musiqueBlind(vue: unknown): string | null {
  const etape = (vue as { etape?: unknown } | null)?.etape;
  return etape === "intro" || etape === "classement" || etape === "resultats" ? "musique_plateau+couche_potager" : null;
}
