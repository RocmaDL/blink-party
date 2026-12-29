// Grand quiz : le niveau de chaque question et le tirage de sa catégorie (uniforme parmi celles qui ont encore une
// question du niveau voulu, jamais la même deux fois de suite).
import type { AleaMiniJeu } from "../contrat.js";
import { CATEGORIES_QUIZ, genererQuestion } from "./categories.js";
import { melanger } from "./generateurs.js";
import { ECRITES } from "./ecrites/index.js";
import type { IdCategorieQuiz, Niveau, QuestionQuiz, QuestionsEcrites } from "./question.js";

/** Sur 10 : 1–3 facile, 4–7 moyen, 8–10 difficile ; proportionnel sinon (la première est toujours facile). */
export function niveauDeLaQuestion(numero: number, total: number): Niveau {
  if (numero <= Math.max(1, Math.round(total * 0.3))) return "facile";
  return numero <= Math.round(total * 0.7) ? "moyen" : "difficile";
}

export function tirerQuestion(numero: number, total: number, alea: AleaMiniJeu, precedente: IdCategorieQuiz | null, dejaPosees: ReadonlySet<string>, ecrites: QuestionsEcrites = ECRITES): QuestionQuiz {
  const niveau = niveauDeLaQuestion(numero, total);
  for (const categorie of melanger(CATEGORIES_QUIZ, alea)) {
    if (categorie === precedente) continue;
    const question = genererQuestion(categorie, niveau, alea, dejaPosees, ecrites);
    if (question) return question;
  }
  // Repli si tout le reste est épuisé (inatteignable en pratique) : peut alors suivre une question de maths.
  const question = genererQuestion("maths", niveau, alea, dejaPosees, ecrites);
  if (!question) throw new Error("Grand quiz : plus aucune question à poser.");
  return question;
}
