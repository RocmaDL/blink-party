import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lectureMs, nouvelles } from "./annonces.ts";

describe("annonces de la télé", () => {
  it("ne redit pas ce qui était déjà là, même quand la liste glisse", () => {
    assert.deepEqual(nouvelles([], ["a"]), ["a"]);
    assert.deepEqual(nouvelles(["a", "b", "c"], ["b", "c", "d"]), ["d"]);
    assert.deepEqual(nouvelles(["a", "b"], ["b"]), []);
    assert.deepEqual(nouvelles(["a"], []), []);
  });
  it("redit une phrase qui revient", () => {
    assert.deepEqual(nouvelles(["a"], ["a", "a"]), ["a"]);
    assert.deepEqual(nouvelles(["a", "b", "a"], ["b", "a", "a"]), ["a"]);
  });
  it("laisse le temps de lire, sans traîner", () => {
    assert.equal(lectureMs("Oui"), 2400);
    assert.equal(lectureMs("x".repeat(50)), 4000);
    assert.equal(lectureMs("x".repeat(300)), 7000);
  });
});
