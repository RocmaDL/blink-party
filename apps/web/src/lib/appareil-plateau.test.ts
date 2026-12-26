import { describe, it } from "node:test";
import assert from "node:assert/strict";

const { controlerAppareil, lireCodePanne, lireNiveau, niveauSuivant, texteDePanne } = (await import(new URL("./appareil-plateau.ts", import.meta.url).href)) as typeof import("./appareil-plateau");

/** Le vrai moteur WebAssembly de Node, avec ou sans WebGL 2, juste après une panne ou non. */
const node = (webgl2: boolean, panne = false) => ({ webgl2: () => webgl2, wasm: (o: number[]) => WebAssembly.validate(new Uint8Array(o)), panneRecente: () => panne });

describe("contrôle de l’appareil", () => {
  it("un navigateur à jour passe : les deux modules d’essai sont valides", () => {
    assert.equal(controlerAppareil(node(true)), null);
  });
  it("sans WebGL 2, le code le dit", () => {
    assert.equal(controlerAppareil(node(false)), "webgl2");
  });
  it("sans WebGL 2 juste après une panne, l’appareil n’est pas en cause : le plateau est redemandé", () => {
    assert.equal(controlerAppareil(node(false, true)), null);
  });
  it("sans SIMD ou sans exceptions, le navigateur est trop ancien, même avec WebGL 2", () => {
    assert.equal(controlerAppareil({ ...node(true, true), wasm: () => false }), "navigateur");
    assert.equal(controlerAppareil({ ...node(true), wasm: (o) => o.includes(253) }), "navigateur");
  });
  it("un code inconnu du shell devient une panne du moteur", () => {
    assert.equal(lireCodePanne("memoire"), "memoire");
    assert.equal(lireCodePanne("autre"), "moteur");
    assert.equal(lireCodePanne(undefined), "moteur");
  });
  it("chaque panne dit que la partie continue, et quoi faire", () => {
    for (const c of ["webgl2", "navigateur", "memoire", "contexte-perdu", "moteur"] as const) {
      assert.match(texteDePanne(c).conseil, /^La partie continue sur les téléphones\. .+\.$/);
    }
  });
});

describe("réglage de l’image", () => {
  it("une valeur inconnue vaut automatique ; la touche fait le tour des quatre", () => {
    assert.equal(lireNiveau("ultra"), "auto");
    assert.equal(lireNiveau(null), "auto");
    assert.deepEqual(["auto", "haute", "moyenne", "basse"].map((n) => niveauSuivant(lireNiveau(n))), ["haute", "moyenne", "basse", "auto"]);
  });
});
