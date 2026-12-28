// Catalogue des modules serveur pour les pages de développement : le registre réel (donc aussi les jeux créés par
// `npm run nouveau-mini-jeu`) plus les exemples de la documentation, qui ne sont jamais au registre de production.
import { MODULES_EXEMPLES, REGISTRE_MINI_JEUX, type ModuleMiniJeu } from "@serveur/mini-jeux/index.js";

export interface EntreeCatalogue {
  module: ModuleMiniJeu;
  exemple: boolean;
}

export function catalogue(): EntreeCatalogue[] {
  const reels = [...REGISTRE_MINI_JEUX.values()].map((module) => ({ module, exemple: false }));
  const exemples = MODULES_EXEMPLES.filter((m) => !REGISTRE_MINI_JEUX.has(m.declaration.id)).map((module) => ({ module, exemple: true }));
  return [...reels, ...exemples];
}

export function trouverModule(id: string): EntreeCatalogue | null {
  return catalogue().find((e) => e.module.declaration.id === id) ?? null;
}
