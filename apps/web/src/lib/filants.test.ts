import assert from "node:assert/strict";
import { describe, it } from "node:test";

const m = (await import(new URL("./filants.ts", import.meta.url).href)) as typeof import("./filants");

describe("séquence des Blinks filants", () => {
  it("dure comme la phase du serveur : 4 s puis 15 s par catégorie, plus le tirage", () => {
    assert.equal(m.dureeFilantsMs(2, false), 34_000);
    assert.equal(m.dureeFilantsMs(2, true), 42_000);
  });

  it("introduction, puis règle, podium et gagnant dans chaque catégorie", () => {
    assert.deepEqual(m.etapeFilants(0, 2), { moment: "intro", index: 0, dansMoment: 0 });
    assert.equal(m.etapeFilants(3999, 2).moment, "intro");
    assert.deepEqual(m.etapeFilants(4000, 2), { moment: "regle", index: 0, dansMoment: 0 });
    assert.deepEqual(m.etapeFilants(4000 + 6000, 2), { moment: "podium", index: 0, dansMoment: 0 });
    assert.deepEqual(m.etapeFilants(4000 + 11_000, 2), { moment: "gagnant", index: 0, dansMoment: 0 });
    assert.deepEqual(m.etapeFilants(4000 + 15_000, 2), { moment: "regle", index: 1, dansMoment: 0 });
  });

  it("le gagnant apparaît quand le serveur ajoute son Blink (11 s après le début de la catégorie)", () => {
    assert.equal(m.FILANTS_GAGNANT_MS, 11_000);
  });

  it("après la dernière catégorie (tirage), reste sur son gagnant", () => {
    const e = m.etapeFilants(4000 + 2 * 15_000 + 5000, 2);
    assert.equal(e.index, 1);
    assert.equal(e.moment, "gagnant");
  });

  it("aucune catégorie : introduction seule", () => {
    assert.equal(m.etapeFilants(20_000, 0).moment, "intro");
  });

  it("les marches du podium apparaissent une à une", () => {
    assert.equal(m.marchesVisibles(0, 3), 1);
    assert.equal(m.marchesVisibles(1200, 3), 2);
    assert.equal(m.marchesVisibles(5000, 3), 3);
    assert.equal(m.marchesVisibles(5000, 2), 2);
  });
});
