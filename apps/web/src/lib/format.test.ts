import assert from "node:assert/strict";
import { describe, it } from "node:test";

const F = (await import(new URL("./format.ts", import.meta.url).href)) as typeof import("./format");

describe("nombres et phrases", () => {
  it("les nombres s’écrivent à la française, avec la seule espace insécable des polices", () => {
    assert.deepEqual([F.nombre(3.5), F.nombre(12), F.nombre(1250), F.nombre(2.25)], ["3,5", "12", "1\u00A0250", "2,3"]);
    assert.equal(F.signe(-3), "−3");
  });

  it("les phrases du serveur gardent leur ponctuation et leurs nombres sur la même ligne", () => {
    assert.equal(F.insecables("Où envoyer le Blink ?"), "Où envoyer le Blink\u00A0?");
    assert.equal(F.insecables("Il te manque 12 pièces"), "Il te manque 12\u00A0pièces");
    assert.equal(F.insecables("Joue « Ancre » : 2 fois"), "Joue «\u00A0Ancre\u00A0»\u00A0: 2\u00A0fois");
  });

  it("un nom de lieu perd son article pour une étiquette", () => {
    assert.deepEqual(["la Station", "le Port", "l’Observatoire", "Lunette"].map(F.sansArticle), ["Station", "Port", "Observatoire", "Lunette"]);
  });

  it("« de » s’élide devant une voyelle", () => {
    assert.deepEqual(["Léa", "Inès", "Élodie", "Hugo", "8bits"].map((n) => `${F.de(n)}${n}`), ["de Léa", "d’Inès", "d’Élodie", "de Hugo", "de 8bits"]);
  });
});
