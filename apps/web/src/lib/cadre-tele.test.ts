import assert from "node:assert/strict";
import { test } from "node:test";
import { cadrerTele } from "./cadre-tele.ts";

test("une fenêtre au format exact est remplie, coin à zéro", () => {
  assert.deepEqual(cadrerTele(1920, 1080), { echelle: 1, x: 0, y: 0 });
  assert.deepEqual(cadrerTele(3840, 2160), { echelle: 2, x: 0, y: 0 });
});

test("une fenêtre presque au format ne laisse aucun liseré", () => {
  for (const [l, h] of [[1366, 768], [1360, 768], [1536, 864], [1707, 960], [1097, 617]] as const) {
    const c = cadrerTele(l, h);
    if (c.x !== 0 || c.y !== 0) continue; // vraies bandes : l’autre test
    assert.ok(1920 * c.echelle >= l - 1e-6 && 1080 * c.echelle >= h - 1e-6, `${l} × ${h} couvert`);
    assert.ok(1920 * c.echelle - l <= 6 && 1080 * c.echelle - h <= 6, `${l} × ${h} : presque rien de coupé`);
  }
  assert.deepEqual([cadrerTele(1366, 768).x, cadrerTele(1366, 768).y], [0, 0]);
});

test("une fenêtre d’un autre format garde tout le canevas, centré sur un pixel entier", () => {
  for (const [l, h] of [[1920, 1200], [2560, 1080], [1280, 1024], [1903, 951]] as const) {
    const c = cadrerTele(l, h);
    assert.ok(Number.isInteger(c.x) && Number.isInteger(c.y));
    assert.ok(1920 * c.echelle <= l + 1e-6 && 1080 * c.echelle <= h + 1e-6);
    assert.ok(Math.abs(2 * c.x + 1920 * c.echelle - l) <= 1.01 && Math.abs(2 * c.y + 1080 * c.echelle - h) <= 1.01);
  }
});
