import assert from "node:assert/strict";
import { describe, it } from "node:test";

const P = (await import(new URL("./presentation.ts", import.meta.url).href)) as typeof import("./presentation");

describe("films et entraînement", () => {
  it("l’entraînement se joue comme le vrai jeu", () => {
    assert.deepEqual(["intro", "entrainement", "jeu", "resultats", null].map(P.seJoue), [false, true, true, false, false]);
  });
  it("le compte des votes ne dépasse jamais ceux qu’on attend (un joueur vient de partir)", () => {
    assert.equal(P.compteVote({ passes: ["a", "b"], attendus: 4 }), "2\u00a0/\u00a04");
    assert.equal(P.compteVote({ passes: ["a", "b"], attendus: 1 }), "1\u00a0/\u00a01");
  });
  it("un film part du début ; une télé rechargée reprend où l’on en est, sans dépasser la fin", () => {
    const a = (ecoulesMs: number, margeMs = 3000) => P.positionDuFilm({ dureeS: 20, finA: 20_000 + margeMs, maintenant: ecoulesMs });
    assert.deepEqual([a(0), a(2500), a(12_000), a(60_000)], [0, 0, 9, 20]);
    assert.equal(P.positionDuFilm({ dureeS: Number.NaN, finA: 0, maintenant: 0 }), 0);
  });
});
