// Grand quiz : une question d’une catégorie et d’un niveau donnés, générée ou écrite.
import type { AleaMiniJeu } from "../contrat.js";
import { ECRITES } from "./ecrites/index.js";
import { questionCapitales, questionCarte, questionDrapeaux, questionEcrite, questionMaths } from "./generateurs.js";
import { NOMS_CATEGORIES, type IdCategorieQuiz, type Niveau, type QuestionQuiz, type QuestionsEcrites } from "./question.js";

export const CATEGORIES_QUIZ = Object.keys(NOMS_CATEGORIES) as IdCategorieQuiz[];

/** `null` si la catégorie n’a plus rien de ce niveau dans la partie. */
export function genererQuestion(categorie: IdCategorieQuiz, niveau: Niveau, alea: AleaMiniJeu, dejaPosees: ReadonlySet<string>, ecrites: QuestionsEcrites = ECRITES): QuestionQuiz | null {
  switch (categorie) {
    case "drapeaux":
      return questionDrapeaux(niveau, alea, dejaPosees);
    case "capitales":
      return questionCapitales(niveau, alea, dejaPosees);
    case "carte":
      return questionCarte(niveau, alea, dejaPosees);
    case "maths":
      return questionMaths(niveau, alea, dejaPosees);
    default:
      return questionEcrite(categorie, niveau, alea, dejaPosees, ecrites[categorie] ?? []);
  }
}
