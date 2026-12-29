import type { Definition } from "../moteur/temps";
import { baladeMystere } from "./balade-mystere";
import { blindTest } from "./blind-test";
import { caVaSauter } from "./ca-va-sauter";
import { compteJuste } from "./compte-juste";
import { intro } from "./intro";
import { objets } from "./objets";
import { memePasPeur } from "./meme-pas-peur";
import { rouletteATartes } from "./roulette-a-tartes";
import { toutPourMaPomme } from "./tout-pour-ma-pomme";
import { traitPourTrait } from "./trait-pour-trait";

export const FILMS: Record<string, Definition> = Object.fromEntries([intro, objets, caVaSauter, toutPourMaPomme, rouletteATartes, baladeMystere, blindTest, memePasPeur, traitPourTrait, compteJuste].map((f) => [f.id, f]));
