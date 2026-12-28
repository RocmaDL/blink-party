// Pendant le jeu, la balade prend tout l’écran de la télé : la ligne « Clin d’œil n° 3 » s’efface. Module à part, sans dépendance :
// le registre des mini-jeux l’importe sans charger les écrans.

export const teleEntiere = (vue: unknown): boolean => (vue as { etape?: unknown } | null)?.etape === "jeu";
