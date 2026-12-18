import { compteJuste } from "./compte-juste.js";

export interface ModuleReponseMiniJeu {
  id: string;
  /** Retourne le message attendu par le mini-jeu, ou null si la vue n'est pas jouable. */
  creerMessage(vue: unknown): unknown | null;
}

export const modulesMiniJeux: ReadonlyMap<string, ModuleReponseMiniJeu> = new Map([
  [compteJuste.id, compteJuste],
]);
