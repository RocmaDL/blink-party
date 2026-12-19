import { describe, expect, it } from "vitest";
import { classer, depouiller, normaliser, validerIndice, validerProposition } from "../src/mini-jeux/passager-clandestin-regles.js";

describe("passager clandestin : règles", () => {
  it("normalise", () => {
    expect(normaliser("Éléphants")).toBe("elephant");
    expect(normaliser("  Pomme-de-Terre ")).toBe("pommedeterre");
    expect(normaliser("chevaux")).toBe("chevau");
    expect(normaliser("s")).toBe("s");
  });
  it("valide les indices", () => {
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
  it("dépouille", () => {
    expect(depouiller(new Map([["a", "c"], ["b", "c"], ["c", "a"]])).elimine).toBe("c");
    expect(depouiller(new Map([["a", "c"], ["c", "a"]])).elimine).toBeNull();
    expect(depouiller(new Map()).elimine).toBeNull();
  });
  it("classe : le passager gagne", () => {
    // d = passager ; b éliminé manche 1, c éliminé manche 2, a encore en jeu
    const r = classer({
      ids: ["a", "b", "c", "d"], passager: "d", gagnant: "passager",
      elimineManche: new Map([["b", 1], ["c", 2]]),
      votesJustes: new Map(), votesRecus: new Map([["b", 3], ["c", 2]]),
    });
    expect(r).toEqual(["d", "a", "c", "b"]);
  });
  it("classe : le passager gagne, départage par voix reçues puis id", () => {
    const r = classer({
      ids: ["a", "b", "c", "d"], passager: "d", gagnant: "passager",
      elimineManche: new Map(),
      votesJustes: new Map(), votesRecus: new Map([["a", 2], ["b", 0], ["c", 0]]),
    });
    expect(r).toEqual(["d", "b", "c", "a"]);
  });
  it("classe : l’équipage gagne", () => {
    // d passager éliminé manche 2 ; c éliminé manche 1 ; a et b en jeu
    const r = classer({
      ids: ["a", "b", "c", "d"], passager: "d", gagnant: "equipage",
      elimineManche: new Map([["c", 1], ["d", 2]]),
      votesJustes: new Map([["a", 1], ["b", 2], ["c", 2]]), votesRecus: new Map(),
    });
    expect(r).toEqual(["b", "c", "a", "d"]);
  });
  it("classe : l’équipage gagne, à égalité de votes justes", () => {
    const r = classer({
      ids: ["a", "b", "c", "d"], passager: "d", gagnant: "equipage",
      elimineManche: new Map([["a", 1], ["b", 2], ["d", 3]]),
      votesJustes: new Map([["a", 1], ["b", 1], ["c", 1]]), votesRecus: new Map(),
    });
    expect(r).toEqual(["c", "b", "a", "d"]);
  });
});
