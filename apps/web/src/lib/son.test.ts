import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { lireSonCoupe, reglerSonCoupe, sonCoupeDepuis } = (await import(new URL("./son.ts", import.meta.url).href)) as typeof import("./son");

describe("muet de la télé commandé par le Capitaine", () => {
  it("le son reste actif si le réglage est absent (serveur plus ancien) ou vrai", () => {
    assert.equal(sonCoupeDepuis(undefined), false);
    assert.equal(sonCoupeDepuis({}), false);
    assert.equal(sonCoupeDepuis({ sonTele: true }), false);
  });
  it("le son est coupé quand le réglage vaut faux", () => {
    assert.equal(sonCoupeDepuis({ sonTele: false }), true);
  });
  it("le muet appliqué est relu par les effets", () => {
    reglerSonCoupe(true);
    assert.equal(lireSonCoupe(), true);
    reglerSonCoupe(false);
    assert.equal(lireSonCoupe(), false);
  });
});
