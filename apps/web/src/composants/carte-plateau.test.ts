import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CadreCarte } from "../lib/gestes-carte";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("./outils/charger-tsx.mjs");
const { borner, versEcran } = (await importer("../lib/gestes-carte.ts")) as typeof import("../lib/gestes-carte");
const { pointsDuPlan } = (await importer("../lib/plan-plateau.ts")) as typeof import("../lib/plan-plateau");
const { echelleNombres, K_NOMBRES, vueDeDepart } = (await importer("./carte-plateau/vue.ts")) as typeof import("./carte-plateau/vue");
const { plateauParId, PLATEAUX_PROPOSES } = await import("@blink/shared");

// La place au-dessus des boutons, sur un téléphone de 390 × 664.
const CADRE: CadreCarte = { largeur: 390, hauteur: 354, carteL: 2_000, carteH: 2_000, kMin: 0.18, kMax: 3 };
const HAUT = 52;
const visible = (v: ReturnType<typeof vueDeDepart>, p: { x: number; y: number }) => {
  const e = versEcran(v, p);
  return e.x > 0 && e.x < CADRE.largeur && e.y > HAUT && e.y < CADRE.hauteur;
};

describe("la carte s’ouvre au bon endroit", () => {
  const moi = { x: 1_000, y: 1_000 };

  it("mon pion, mes cases à portée et le Blink, sous l’aide et au-dessus des boutons", () => {
    const portee = [{ x: 1_075, y: 1_000 }, { x: 1_150, y: 1_040 }, { x: 1_080, y: 1_110 }];
    const blink = { x: 1_200, y: 1_100 };
    const v = vueDeDepart(moi, portee, blink, CADRE, HAUT);
    for (const p of [moi, ...portee, blink]) assert.ok(visible(v, p));
  });

  it("une case au bout d’une navette ne prive pas les autres de leur taille", () => {
    const proches = [{ x: 1_075, y: 1_000 }, { x: 1_150, y: 1_000 }];
    const v = vueDeDepart(moi, [{ x: 60, y: 1_900 }, ...proches], undefined, CADRE, HAUT);
    for (const p of [moi, ...proches]) assert.ok(visible(v, p));
    assert.ok(v.k >= K_NOMBRES);
  });

  it("sans pion, la carte montre le Blink", () => {
    assert.ok(visible(vueDeDepart(undefined, [], moi, CADRE, HAUT), moi));
  });
});

it("les nombres du dé font 16 px à l’écran au moins, à tous les zooms", () => {
  for (let k = K_NOMBRES; k < 1.143; k += 0.05) assert.ok(16 * echelleNombres(k) * k >= 15.99, `zoom ${k}`);
});

it("deux cases voisines ne se touchent sur aucun plateau à l’échelle de la carte", () => {
  for (const id of PLATEAUX_PROPOSES) {
    const plateau = plateauParId(id)!;
    const points = pointsDuPlan(plateau.cases, 25);
    const l = [...points.values()];
    const ecart = Math.min(...l.flatMap((a, i) => l.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
    assert.ok(ecart >= 74.99, `${id} : ${ecart}`);
  }
});

it("la vue reste dans les limites de la carte", () => {
  const v = borner(vueDeDepart({ x: 40, y: 40 }, [], undefined, CADRE, HAUT), CADRE);
  assert.ok(v.x <= 0 && v.y <= 0);
});
