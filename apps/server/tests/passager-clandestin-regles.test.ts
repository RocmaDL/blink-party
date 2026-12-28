import { describe, expect, it } from "vitest";
import { MOTS, THEMES, VAGUES } from "../src/mini-jeux/passager-clandestin-mots.js";
import { depouiller, normaliser, validerIndice, validerProposition } from "../src/mini-jeux/passager-clandestin-regles.js";

describe("passager clandestin : règles pures et mots", () => {
  it("normalise : sans accents, majuscules, espaces, tirets ni pluriel", () => {
    expect(normaliser("Éléphants")).toBe("elephant");
    expect(normaliser("  Pomme-de-Terre ")).toBe("pommedeterre");
    expect(normaliser("chevaux")).toBe("chevau");
    expect(normaliser("SAC A DOS")).toBe(normaliser("sac à dos"));
    expect(normaliser("s")).toBe("s");
  });
  it("valide les indices : un mot, avec des lettres, jamais le mot secret", () => {
    expect(validerIndice("  fruit ", "pomme")).toEqual({ mot: "fruit" });
    expect(validerIndice("Pommes", "pomme")).toHaveProperty("erreur");
    expect(validerIndice("deux mots", null)).toHaveProperty("erreur");
    expect(validerIndice("x".repeat(25), null)).toHaveProperty("erreur");
    for (const m of [null, 42, {}, "", "   ", "🚀🚀", "123"]) expect(validerIndice(m, null)).toHaveProperty("erreur");
  });
  it("valide les propositions : espaces intérieurs permis, au moins une lettre", () => {
    expect(validerProposition("  sac à dos ")).toEqual({ mot: "sac à dos" });
    for (const m of [null, {}, "", "   ", "🚀🚀", "x".repeat(25)]) expect(validerProposition(m)).toHaveProperty("erreur");
  });
  it("dépouille : un seul en tête est éliminé, sinon personne", () => {
    expect(depouiller(new Map([["a", "c"], ["b", "c"], ["c", "a"]]))).toMatchObject({ elimine: "c", tetes: ["c"] });
    expect(depouiller(new Map([["a", "c"], ["c", "a"]]))).toMatchObject({ elimine: null, tetes: ["c", "a"] });
    expect(depouiller(new Map())).toMatchObject({ elimine: null, tetes: [] });
  });
  it("144 mots distincts ; aucun indice de bot n’est un mot de son thème ; tous d’un seul mot", () => {
    expect(new Set(MOTS.map(normaliser)).size).toBe(144);
    for (const t of THEMES) for (const i of t.indices) {
      expect(i).toMatch(/^\S+$/);
      expect(t.mots.map(normaliser)).not.toContain(normaliser(i));
    }
    for (const v of VAGUES) expect(v).toMatch(/^\S+$/);
    expect(new Set(VAGUES).size).toBe(VAGUES.length);
  });
});
