import assert from "node:assert/strict";
import { describe, it } from "node:test";

const m = (await import(new URL("./version-site.ts", import.meta.url).href)) as typeof import("./version-site");

describe("version du site", () => {
  it("recharge quand le site a changé", () => {
    assert.equal(m.doitRecharger("1", "2", null), true);
    assert.equal(m.doitRecharger("1", "3", "2"), true);
  });
  it("ne recharge pas pour la même version, ni deux fois pour la même", () => {
    assert.equal(m.doitRecharger("1", "1", null), false);
    assert.equal(m.doitRecharger("1", "2", "2"), false);
  });
  it("ne recharge pas en développement, ni sur une réponse sans version", () => {
    assert.equal(m.doitRecharger("", "2", null), false);
    for (const servie of [undefined, "", 2, null]) assert.equal(m.doitRecharger("1", servie, null), false);
  });
  it("revérifie après coup : le site peut revenir après le serveur", () => {
    assert.equal(m.VERIFICATIONS_VERSION_MS[0], 0);
    assert.ok(Math.max(...m.VERIFICATIONS_VERSION_MS) >= 30_000);
  });
});
