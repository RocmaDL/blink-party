// Généré par scripts/blind-test-catalogue.mjs : ne pas modifier à la main.
import type { MorceauBlindTest } from "./types.js";
import { MORCEAUX_CHANSONS_FRANCAISES } from "./chansons-francaises.js";
import { MORCEAUX_ECRANS } from "./ecrans.js";
import { MORCEAUX_RAP_ET_DANCE } from "./rap-et-dance.js";
import { MORCEAUX_TUBES_INTERNATIONAUX } from "./tubes-internationaux.js";

export { CATEGORIES_BLIND_TEST, type IdCategorieBlindTest } from "./categories.js";
export type { MorceauBlindTest } from "./types.js";

export const MORCEAUX_BLIND_TEST: readonly MorceauBlindTest[] = [...MORCEAUX_CHANSONS_FRANCAISES, ...MORCEAUX_ECRANS, ...MORCEAUX_RAP_ET_DANCE, ...MORCEAUX_TUBES_INTERNATIONAUX];
