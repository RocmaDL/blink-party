import assert from "node:assert/strict";
import { describe, it } from "node:test";

const m = (await import(new URL("./filants.ts", import.meta.url).href)) as typeof import("./filants");

it("la raison du gain se lit dans la scène du serveur, une par catégorie", () => {
  const scene = (nom: string, donnees?: Record<string, unknown>) => ({ id: "x", tour: 12, type: "scene" as const, nom, dureeMs: 1, ...(donnees ? { donnees } : {}) });
  const lues = m.phrasesFilants([scene("tirage", { joueurId: "j1" }), scene("blink_filant", { categorie: "voyage", rang: 2, phrase: "Léa, deuxième, gagne." }), scene("blink_filant", { categorie: "vieux" }), scene("blink_filant")]);
  assert.deepEqual([...lues], [["voyage", "Léa, deuxième, gagne."]]);
});

describe("séquence des Blinks filants", () => {
  it("dure comme la phase du serveur : 4 s puis 15 s par catégorie, plus le tirage", () => {
    assert.equal(m.dureeFilantsMs(2, false), 34_000);
    assert.equal(m.dureeFilantsMs(2, true), 42_000);
  });

  it("introduction, puis règle, podium et gagnant dans chaque catégorie", () => {
    assert.deepEqual(m.etapeFilants(0, 2), { moment: "intro", index: 0, dansMoment: 0 });
    assert.equal(m.etapeFilants(3999, 2).moment, "intro");
    assert.deepEqual(m.etapeFilants(4000, 2), { moment: "regle", index: 0, dansMoment: 0 });
    assert.deepEqual(m.etapeFilants(4000 + 6000, 2), { moment: "podium", index: 0, dansMoment: 0 });
    assert.deepEqual(m.etapeFilants(4000 + 11_000, 2), { moment: "gagnant", index: 0, dansMoment: 0 });
    assert.deepEqual(m.etapeFilants(4000 + 15_000, 2), { moment: "regle", index: 1, dansMoment: 0 });
  });

  it("le gagnant apparaît quand le serveur ajoute son Blink (11 s après le début de la catégorie)", () => {
    assert.equal(m.FILANTS_GAGNANT_MS, 11_000);
  });

  it("après la dernière catégorie (tirage), reste sur son gagnant", () => {
    const e = m.etapeFilants(4000 + 2 * 15_000 + 5000, 2);
    assert.equal(e.index, 1);
    assert.equal(e.moment, "gagnant");
  });

  it("aucune catégorie : introduction seule", () => {
    assert.equal(m.etapeFilants(20_000, 0).moment, "intro");
  });

  it("les marches du podium apparaissent une à une", () => {
    assert.equal(m.marchesVisibles(0, 3), 1);
    assert.equal(m.marchesVisibles(1200, 3), 2);
    assert.equal(m.marchesVisibles(5000, 3), 3);
    assert.equal(m.marchesVisibles(5000, 2), 2);
  });
});

describe("écrans de fin joués par le plateau", () => {
  it("le podium et les Blinks filants, si Godot est prêt ; sinon la page les affiche", () => {
    for (const ecran of ["podium", "filants"]) {
      assert.equal(m.finJoueeParLePlateau(ecran, true, true), true, ecran);
      assert.equal(m.finJoueeParLePlateau(ecran, false, true), false, `${ecran} sans Godot`);
    }
  });

  it("sans la scène 3D des Blinks filants, la page garde leur écran", () => {
    assert.equal(m.finJoueeParLePlateau("filants", true, false), false);
    assert.equal(m.finJoueeParLePlateau("podium", true, false), true);
  });

  it("aucun autre écran n’est laissé au plateau", () => {
    for (const ecran of ["lobby", "introduction", "jeu", "clin", "mini_jeu", "recompenses"]) assert.equal(m.finJoueeParLePlateau(ecran, true, true), false, ecran);
  });

  it("du plateau à la roue des mini-jeux, pas de rideau ; il revient pour le mini-jeu, ou si Godot manque", () => {
    assert.equal(m.memeLieu("jeu", "clin", true), true);
    assert.equal(m.memeLieu("jeu", "clin", false), false);
    assert.equal(m.memeLieu("clin", "mini_jeu", true), false);
    assert.equal(m.memeLieu("filants", "podium", true), true);
    assert.equal(m.memeLieu("jeu", "filants", true), false);
  });
});
