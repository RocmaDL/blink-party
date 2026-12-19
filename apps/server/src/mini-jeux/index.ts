// Registre des mini-jeux. Ajouter un mini-jeu : créer son fichier dans ce dossier (un export `ModuleMiniJeu`),
// l’importer ici et l’ajouter à la liste. Voir README.md. Les déclarations sont vérifiées à l’enregistrement.
import { compteJuste } from "./compte-juste.js";
import type { ModuleMiniJeu } from "./contrat.js";
import { creerRegistre } from "./verification.js";

const MODULES: ModuleMiniJeu[] = [compteJuste];

export const REGISTRE_MINI_JEUX: ReadonlyMap<string, ModuleMiniJeu> = creerRegistre(MODULES);

export type * from "./contrat.js";
export { S, validerSchema } from "./schema.js";
export { CAPACITES_HOTE, creerRegistre, verifierDeclaration } from "./verification.js";
