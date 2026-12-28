import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { lireManifeste } = (await import(new URL("./manifeste-son.ts", import.meta.url).href)) as typeof import("./manifeste-son");

describe("manifeste des sons", () => {
  it("vide_si_absent_ou_invalide", () => {
    assert.deepEqual(lireManifeste(null), {});
    assert.deepEqual(lireManifeste("x"), {});
    assert.deepEqual(lireManifeste(undefined), {});
  });
  it("lit_les_entrees_valides_et_ignore_les_autres", () => {
    const m = lireManifeste({
      clic: { fichier: "clic.ogg", duree_s: 0.2, boucle: false, volume: 0.8, usage: "x" },
      musique_lobby: { fichier: "musique_lobby.ogg", boucle: true },
      piege: { fichier: "../secret.ogg" },
      casse: { duree_s: 1 },
      nul: null,
    });
    assert.deepEqual(Object.keys(m).sort(), ["clic", "musique_lobby"]);
    assert.equal(m.clic?.volume, 0.8);
    assert.equal(m.musique_lobby?.boucle, true);
    assert.equal(m.musique_lobby?.volume, 1);
  });
  it("lit_la_baisse_de_la_musique_et_refuse_les_valeurs_folles", () => {
    const m = lireManifeste({ a: { fichier: "a.ogg", baisse_db: 7, duree_s: 1.5 }, b: { fichier: "b.ogg", baisse_db: 400 }, c: { fichier: "c.ogg", baisse_db: -3 } });
    assert.equal(m.a?.baisseDb, 7);
    assert.equal(m.a?.dureeS, 1.5);
    assert.equal(m.b?.baisseDb, undefined);
    assert.equal(m.c?.baisseDb, undefined);
  });
});
