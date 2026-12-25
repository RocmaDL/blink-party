import assert from "node:assert/strict";
import { test } from "node:test";
import { HeureServeur } from "./heure-serveur.ts";

test("l’heure suit le serveur, s’arrête pendant une pause et repart sans saut", () => {
  let montre = 1_000;
  const h = new HeureServeur(() => montre);
  h.caler({ maintenantServeur: 50_000 });
  montre += 400;
  assert.equal(h.lire(), 50_400);

  h.caler({ maintenantServeur: 50_400, pause: { message: null } });
  montre += 600_000;
  assert.equal(h.lire(), 50_400);

  // Le serveur a gelé son heure pendant la pause : elle reprend où elle en était.
  h.caler({ maintenantServeur: 50_400, pause: null });
  montre += 100;
  assert.equal(h.lire(), 50_500);
});
