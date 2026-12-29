// Registre des mini-jeux. Ajouter un mini-jeu : créer son fichier dans ce dossier (un export `ModuleMiniJeu`),
// l’importer ici et l’ajouter à la liste. Voir README.md. Les déclarations sont vérifiées à l’enregistrement.
import { compteJuste } from "./compte-juste.js";
import type { ModuleMiniJeu } from "./contrat.js";
import { MODULES_EXEMPLES } from "./exemples/index.js";
import { creerRegistre } from "./verification.js";
import { baladeMystere } from "./balade-mystere.js";
import { blindTest } from "./blind-test.js";
import { caVaSauter } from "./ca-va-sauter.js";
import { memePasPeur } from "./meme-pas-peur.js";
import { rouletteATartes } from "./roulette-a-tartes.js";
import { toutPourMaPomme } from "./tout-pour-ma-pomme.js";
import { traitPourTrait } from "./trait-pour-trait.js";
import { passagerClandestin } from "./passager-clandestin.js";
import { grandQuiz } from "./grand-quiz.js";

const MODULES: ModuleMiniJeu[] = [compteJuste, baladeMystere, blindTest, memePasPeur, caVaSauter, rouletteATartes, toutPourMaPomme, traitPourTrait, passagerClandestin, grandQuiz];

// Exemples de la documentation : jamais en production. `BLINK_MINI_JEUX_EXEMPLES=1` les ajoute au registre (essais en
// partie réelle, avec `BLINK_MINI_JEU=exemple-cibles`) ; la page /dev/mini-jeu du site les propose de toute façon.
if (process.env["BLINK_MINI_JEUX_EXEMPLES"] === "1") MODULES.push(...MODULES_EXEMPLES);

export const REGISTRE_MINI_JEUX: ReadonlyMap<string, ModuleMiniJeu> = creerRegistre(MODULES);

export type * from "./contrat.js";
export { S, validerSchema } from "./schema.js";
export { MODULES_EXEMPLES } from "./exemples/index.js";
export { HoteLocal, RefusHoteLocal } from "./hote-local.js";
export type { EcouteurHoteLocal, EtatHoteLocal, JoueurLocal, OptionsHoteLocal, SousPhaseLocale } from "./hote-local.js";
export { CAPACITES_HOTE, creerRegistre, verifierDeclaration, verifierModule } from "./verification.js";
