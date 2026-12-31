import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

// La roue du plateau 3D découpe ses personnages dans une copie des dessins de la page.
it("la copie des personnages dans le plateau 3D est à jour (sinon : npm run personnages)", async () => {
  // @ts-expect-error script sans types
  const { personnages, SORTIE } = await import("../../scripts/personnages-plateau.mjs");
  assert.equal(readFileSync(SORTIE, "utf8"), personnages());
  assert.ok(!personnages().includes("var("), "Godot ne lit pas les variables CSS");
});
