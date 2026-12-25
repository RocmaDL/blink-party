// L’exception « sans bonne réponse » reste une exception : un jeu qui ne la déclare pas garde sa borne de 90 %, et un jeu qui la
// déclare doit quand même récompenser qui lit la table.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BORNES } from "./conformite/mesures.js";

const lire = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("banc : jeux sans bonne réponse", () => {
  it("la borne de 90 % n’a pas bougé et s’applique à tout jeu qui ne déclare rien", () => {
    expect(BORNES.parfaitGagne).toBe(0.9);
    expect(lire("./conformite/verifier.ts")).toMatch(/if \(!essais\.sansBonneReponse\) expect\(b\.parfaitGagne,[^\n]*toBeGreaterThanOrEqual\(BORNES\.parfaitGagne\)/);
  });
  it("les jeux qui déclarent l’exception sont connus, un par un", () => {
    const declares = readdirSync(new URL(".", import.meta.url)).filter((f) => f.startsWith("mini-jeu-") && /\bsansBonneReponse:/.test(lire(`./${f}`)));
    expect(declares).toEqual(["mini-jeu-tout-pour-ma-pomme.test.ts"]);
  });
});
