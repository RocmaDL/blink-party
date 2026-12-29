import { describe, expect, it } from "vitest";
import { ECRITES } from "../src/mini-jeux/grand-quiz/ecrites/index.js";
import type { Niveau, QuestionEcrite } from "../src/mini-jeux/grand-quiz/question.js";

// Garde-fou de contenu : chaque lot de questions écrites passe par ces règles.
const MINIMUM: Record<Niveau, number> = { facile: 15, moyen: 15, difficile: 10 };
const MOTS_DATES = /\b(actuel(le)?s?|actuellement|en ce moment|cette année|aujourd’hui|récemment)\b/i;

const normaliser = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Problèmes de typographie d’un texte visible (vide si rien à redire). */
function typographie(texte: string): string[] {
  const fautes: string[] = [];
  if (texte.includes("'")) fautes.push("apostrophe droite");
  if (/(^|[^\u00a0])[:;!?]/.test(texte)) fautes.push("pas d’espace insécable avant : ; ! ?");
  if (/«(?!\u00a0)/.test(texte) || /(?<!\u00a0)»/.test(texte)) fautes.push("guillemets sans espace insécable");
  if (texte !== texte.trim() || /\s{2}/.test(texte)) fautes.push("espaces en trop");
  return fautes;
}

const categories = Object.entries(ECRITES) as [string, readonly QuestionEcrite[]][];

describe("Grand quiz : questions écrites", () => {
  it("au moins une catégorie est remplie", () => {
    expect(categories.length).toBeGreaterThan(0);
  });

  it("n’a aucune question en double, toutes catégories confondues", () => {
    const vues = new Set<string>();
    for (const q of Object.values(ECRITES).flat()) {
      const cle = normaliser(q.question);
      expect(vues.has(cle), q.question).toBe(false);
      vues.add(cle);
    }
  });

  describe.each(categories)("%s", (_id, questions) => {
    it("a assez de questions à chaque niveau", () => {
      for (const niveau of Object.keys(MINIMUM) as Niveau[]) {
        expect(questions.filter((q) => q.niveau === niveau).length, niveau).toBeGreaterThanOrEqual(MINIMUM[niveau]);
      }
    });

    it.each(questions.map((q) => [q.question, q] as const))("%s", (_q, q) => {
      const reponses = [q.bonne, ...q.leurres];
      expect(new Set(reponses.map(normaliser)).size, "réponses deux à deux différentes").toBe(4);
      expect(q.question.length, "énoncé ≤ 140").toBeLessThanOrEqual(140);
      for (const r of reponses) {
        expect(r.length, `réponse ≤ 40 : ${r}`).toBeLessThanOrEqual(40);
        expect(r.trim().length, "réponse vide").toBeGreaterThan(0);
      }
      for (const texte of [q.question, ...reponses]) {
        expect(typographie(texte), texte).toEqual([]);
        expect(MOTS_DATES.test(texte), `mot daté : ${texte}`).toBe(false);
      }
    });
  });
});
