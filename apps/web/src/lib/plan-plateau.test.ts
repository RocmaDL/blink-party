// Le plan du plateau sur le téléphone : un doigt touche toujours la bonne case, à tous les zooms.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const P = (await importer("./plan-plateau.ts")) as typeof import("./plan-plateau");
const { PLATEAU_POTAGER_SATURNE: plateau } = await import("@blink/shared");

const points = P.pointsDuPlan(plateau.cases);
const cadre = P.cadreDuPlan(points);

describe("le plan du plateau", () => {
  it("toutes les cases tiennent dans le cadre, avec la place d’un pion au-dessus", () => {
    for (const p of points.values()) {
      assert.ok(p.x - 20 >= cadre.x && p.x + 20 <= cadre.x + cadre.l);
      assert.ok(p.y - 60 >= cadre.y && p.y + 20 <= cadre.y + cadre.h);
    }
  });

  it("un doigt posé sur une case la touche, à tous les zooms", () => {
    for (const k of [0.6, 1, 1.3, 2.6]) for (const [id, p] of points) assert.equal(P.caseTouchee({ x: p.x + 3, y: p.y - 3 }, points, [], k), id, `${id} à ${k}`);
  });

  it("la zone de toucher fait 44 px de large au moins : plus on dézoome, plus elle grandit sur le dessin", () => {
    // La case la plus isolée : rien d’autre à moins de 60 unités dans une direction donnée.
    const seule = new Map([["A", { x: 0, y: 0 }]]);
    for (const k of [0.6, 1, 1.6]) {
      assert.equal(P.caseTouchee({ x: 21 / k, y: 0 }, seule, [], k), "A", `21 px du centre, zoom ${k}`);
      assert.equal(P.caseTouchee({ x: 23 / k, y: 0 }, seule, [], k), null, `23 px du centre, zoom ${k}`);
    }
  });

  it("toucher la tête d’un pion montre sa case, pas celle qu’il cache", () => {
    const deux = new Map([["A", { x: 0, y: 0 }], ["B", { x: 0, y: -40 }]]);
    const pion = [{ x: 0, y: -20, r: 20, caseId: "A" }];
    assert.equal(P.caseTouchee({ x: 0, y: -22 }, deux, pion, 1), "A");
    assert.equal(P.caseTouchee({ x: 0, y: -38 }, deux, pion, 1), "B", "pile sur l’autre case");
    assert.equal(P.caseTouchee({ x: 0, y: -22 }, deux, [], 1), "B", "sans pion, la plus proche");
  });

  it("un chevron par lien, au milieu, dans le sens de la marche", () => {
    const deux = new Map([["A", { x: 0, y: 0 }], ["B", { x: 30, y: 0 }]]);
    assert.equal(P.chevrons([{ de: "A", vers: "B" }], deux, 4), "M13.0 -4.0L17.4 0.0L13.0 4.0");
    assert.equal(P.chevrons([{ de: "B", vers: "A" }], deux, 4), "M17.0 4.0L12.6 0.0L17.0 -4.0");
    assert.equal(P.chevrons(plateau.liens, points).split("M").length - 1, plateau.liens.length);
  });
});
