// Registre des mini-jeux côté web : identifiant du mini-jeu (celui du module serveur) → ses deux vues.
// Chaque entrée déclare, par surface, un rendu (`react` chargé en différé, ou `iframe`) : voir rendu.tsx.
// Ajouter un mini-jeu : voir README.md dans ce dossier.

import type { ModuleMiniJeu } from "./types";
import { modulePourManifeste, parLePlateau, reactDiffere } from "./rendu";
import { teleEntiere as baladeEntiere } from "./balade-mystere/entiere";
import { musiqueBalade } from "./balade-mystere/musique";
import { voixBalade } from "./balade-mystere/voix";
import { blindTest } from "./blind-test";
import { teleEntiere as compteEntiere } from "./compte-juste/entiere";
import { voixCompte } from "./compte-juste/voix";
import { teleEntiere } from "./meme-pas-peur/entiere";
import { voixMeme } from "./meme-pas-peur/voix";
import { musiqueSauter, teleEntiere as sauterEntiere } from "./ca-va-sauter/entiere";
import { teleEntiere as traitEntiere } from "./trait-pour-trait/entiere";
import { voixTrait } from "./trait-pour-trait/voix";
import { voixPomme } from "./tout-pour-ma-pomme/voix";
import { voixTartes } from "./roulette-a-tartes/voix";
import { teleEntiere as quizEntiere } from "./grand-quiz/entiere";

export const MINI_JEUX: Record<string, ModuleMiniJeu> = {
  "compte-juste": { ...modulePourManifeste(reactDiffere(() => import("./compte-juste").then((m) => m.compteJuste))), teleEntiere: compteEntiere, voix: voixCompte, musique: "musique_compte_juste", sol: "rose" },
  "balade-mystere": { ...modulePourManifeste(reactDiffere(() => import("./balade-mystere").then((m) => m.baladeMystere))), teleEntiere: baladeEntiere, voix: voixBalade, musique: musiqueBalade, sol: "ciel" },
  "blind-test": { ...blindTest, sol: "lilas" },
  "roulette-a-tartes": { ...modulePourManifeste(parLePlateau(reactDiffere(() => import("./roulette-a-tartes").then((m) => m.rouletteATartes)))), voix: voixTartes, sol: "peche" },
  "tout-pour-ma-pomme": { ...modulePourManifeste(parLePlateau(reactDiffere(() => import("./tout-pour-ma-pomme").then((m) => m.toutPourMaPomme)))), voix: voixPomme, sol: "menthe" },
  "meme-pas-peur": { ...modulePourManifeste(reactDiffere(() => import("./meme-pas-peur").then((m) => m.memePasPeur))), teleEntiere, voix: voixMeme, musique: "musique_plateau+couche_port", departAuTelephone: true, sol: "rose" },
  "ca-va-sauter": { ...modulePourManifeste(reactDiffere(() => import("./ca-va-sauter").then((m) => m.caVaSauter))), teleEntiere: sauterEntiere, musique: musiqueSauter, sol: "peche" },
  "trait-pour-trait": { ...modulePourManifeste(reactDiffere(() => import("./trait-pour-trait").then((m) => m.traitPourTrait))), teleEntiere: traitEntiere, voix: voixTrait, musique: "musique_plateau+couche_verger", sol: "lilas" },
  "passager-clandestin": { ...modulePourManifeste(reactDiffere(() => import("./passager-clandestin").then((m) => m.passagerClandestin))), sol: "ciel" },
  "grand-quiz": { ...modulePourManifeste(reactDiffere(() => import("./grand-quiz").then((m) => m.grandQuiz))), teleEntiere: quizEntiere, sol: "menthe" },
};

// Exemples de la documentation (iframe) : réservés au développement, absents du build de production.
// `require` dans une branche constante : webpack supprime la branche (et le module) du build de production,
// ce qu’un `import` statique ne ferait pas.
if (process.env.NODE_ENV !== "production") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Object.assign(MINI_JEUX, (require("./exemples") as typeof import("./exemples")).MINI_JEUX_EXEMPLES);
}

export function trouverMiniJeu(id: string): ModuleMiniJeu | null {
  return MINI_JEUX[id] ?? MINI_JEUX[id.replace(/_/g, "-")] ?? null;
}

export type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "./types";
