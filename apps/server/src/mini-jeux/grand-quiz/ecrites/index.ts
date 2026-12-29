// Questions écrites du Grand quiz, une liste par catégorie (remplies catégorie par catégorie).
import type { QuestionsEcrites } from "../question.js";
import { ART_LITTERATURE } from "./art-litterature.js";
import { CINEMA_SERIES } from "./cinema-series.js";
import { CUISINE } from "./cuisine.js";
import { CULTURE_GENERALE } from "./culture-generale.js";
import { GEOGRAPHIE } from "./geographie.js";
import { HISTOIRE } from "./histoire.js";
import { JEUX_VIDEO } from "./jeux-video.js";
import { LANGUE_FRANCAISE } from "./langue-francaise.js";
import { MARQUES } from "./marques.js";
import { MUSIQUE } from "./musique.js";
import { NATURE } from "./nature.js";
import { SCIENCES } from "./sciences.js";
import { SPORT } from "./sport.js";

export const ECRITES: QuestionsEcrites = {
  "culture-generale": CULTURE_GENERALE,
  histoire: HISTOIRE,
  geographie: GEOGRAPHIE,
  sciences: SCIENCES,
  nature: NATURE,
  "langue-francaise": LANGUE_FRANCAISE,
  "cinema-series": CINEMA_SERIES,
  musique: MUSIQUE,
  sport: SPORT,
  "jeux-video": JEUX_VIDEO,
  "art-litterature": ART_LITTERATURE,
  cuisine: CUISINE,
  marques: MARQUES,
};
