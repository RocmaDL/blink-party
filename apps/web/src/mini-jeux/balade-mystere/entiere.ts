// Pendant le jeu, la balade prend tout l’écran de la télé : à l’essai, le rappel de l’entraînement se pose dans un coin, par-dessus.
// Module à part, sans dépendance : le registre des mini-jeux l’importe sans charger les écrans.

export const teleEntiere = (vue: unknown): boolean => (vue as { etape?: unknown } | null)?.etape === "jeu";
