// Registre des mini-jeux. Ajouter un mini-jeu : créer son fichier dans ce dossier (un export `ModuleMiniJeu`),
// l’importer ici et l’ajouter à la liste. Voir README.md.
import { compteJuste } from "./compte-juste.js";
import type { ModuleMiniJeu } from "./contrat.js";
import { passagerClandestin } from "./passager-clandestin.js";

const MODULES: ModuleMiniJeu[] = [compteJuste, passagerClandestin];

export const REGISTRE_MINI_JEUX: ReadonlyMap<string, ModuleMiniJeu> = new Map(MODULES.map((m) => [m.declaration.id, m]));

export type * from "./contrat.js";
