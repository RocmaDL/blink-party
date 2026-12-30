import assert from "node:assert/strict";
import { it } from "node:test";

await import(new URL("./outils/charger-tsx.mjs", import.meta.url).href);
const { lettresMoyennes, longueurs } = (await import(new URL("./classement/Classement.tsx", import.meta.url).href)) as typeof import("./classement/Classement");

it("la barre a la longueur du score, ou du rang quand il n’y a pas de nombre", () => {
  assert.deepEqual(longueurs([1150, 575, 0]), [1, 0.5, 0]);
  assert.deepEqual(longueurs(["1\u202f150", "575"]), [1, 0.5]);
  assert.deepEqual(longueurs([10, -4]), [1, 0], "un score négatif ne recule pas");
  assert.deepEqual(longueurs([0, 0]), [0, 0], "personne n’a marqué : personne n’avance");
  assert.deepEqual(longueurs([undefined, undefined]), [1, 0.5]);
  assert.deepEqual(longueurs([200, 50, "–"]), [1, 0.25, 0], "un tiret parmi des scores n’efface pas les écarts");
});

it("un nom en capitales compte pour plus large", () => {
  assert.equal(lettresMoyennes("tixi"), 4);
  assert.ok(lettresMoyennes("MOHAMMED-AMN") > lettresMoyennes("Mohammed-Amn") && lettresMoyennes("Mohammed-Amn") > lettresMoyennes("Christabelle"));
});
