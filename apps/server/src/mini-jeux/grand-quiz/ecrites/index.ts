// Questions écrites du Grand quiz, une liste par catégorie (remplies catégorie par catégorie).
import type { QuestionsEcrites } from "../question.js";
import { CULTURE_GENERALE } from "./culture-generale.js";
import { GEOGRAPHIE } from "./geographie.js";
import { HISTOIRE } from "./histoire.js";
import { NATURE } from "./nature.js";
import { SCIENCES } from "./sciences.js";

export const ECRITES: QuestionsEcrites = {
  "culture-generale": CULTURE_GENERALE,
  histoire: HISTOIRE,
  geographie: GEOGRAPHIE,
  sciences: SCIENCES,
  nature: NATURE,
};
