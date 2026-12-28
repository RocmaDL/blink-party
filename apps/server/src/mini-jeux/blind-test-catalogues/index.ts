// Généré par scripts/blind-test-catalogue.mjs : ne pas modifier à la main.
import type { CatalogueBlindTest } from "./types.js";
import { CATALOGUE_TOP_FR } from "./top-fr.js";
import { CATALOGUE_TOP_MONDE } from "./top-monde.js";
import { CATALOGUE_TOUS_TEMPS_FRANCE } from "./tous-temps-france.js";
import { CATALOGUE_TOUS_TEMPS_MONDE } from "./tous-temps-monde.js";

export type { CatalogueBlindTest, MorceauBlindTest } from "./types.js";

export const CATALOGUES_BLIND_TEST: readonly CatalogueBlindTest[] = [CATALOGUE_TOP_FR, CATALOGUE_TOP_MONDE, CATALOGUE_TOUS_TEMPS_FRANCE, CATALOGUE_TOUS_TEMPS_MONDE];
