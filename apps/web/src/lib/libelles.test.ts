// Les textes d’objets du téléphone disent la même chose que le serveur : cible, nombres, longueurs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const { OBJET, REGLE_FILANTS } = (await import(new URL("./libelles.ts", import.meta.url).href)) as typeof import("./libelles");
const serveur = new URL("../../../server/src/", import.meta.url);
const reglages = JSON.parse(readFileSync(new URL("moteur/reglages.json", serveur), "utf8")) as { objets: Record<string, { vol?: number; perte?: number }>; bonus_fin: { categories_tirees: Record<string, number>; blinks_par_categorie: number }; attractions: { pousses: { peage: number } } };
const moduleServeur = (id: string) => readFileSync(new URL(`objets/${id.replaceAll("_", "-")}.ts`, serveur), "utf8");

describe("libellés des objets", () => {
  it("chaque objet du serveur a le même nom et la même règle de cible", () => {
    assert.deepEqual(Object.keys(OBJET).sort(), Object.keys(reglages.objets).sort());
    for (const [id, o] of Object.entries(OBJET)) {
      const code = moduleServeur(id);
      assert.ok(code.includes(`nom: "${o.nom}"`), `${id} : nom différent de celui du serveur`);
      assert.equal(o.cible, code.includes('cible: "joueur"'), `${id} : cible`);
    }
  });

  it("les nombres écrits sont ceux des réglages", () => {
    assert.ok(OBJET.main_baladeuse.effet.includes(`${reglages.objets["main_baladeuse"]?.vol} pièces`));
    assert.ok(OBJET.main_baladeuse.court.includes(`${reglages.objets["main_baladeuse"]?.vol} pièces`));
    assert.ok(OBJET.peau_de_banane.effet.includes(`perd ${reglages.objets["peau_de_banane"]?.perte} pièces`));
    const [, mini, maxi] = /rng\.entier\((\d+), (\d+)\)/.exec(moduleServeur("peau_de_banane")) ?? [];
    assert.ok(OBJET.peau_de_banane.effet.includes(`${mini} à ${maxi} cases`));
    assert.ok(OBJET.graine.effet.includes(`Péage\u00A0: ${reglages.attractions.pousses.peage}\u00A0pièces`));
  });

  it("la phrase des Blinks filants reste vraie à toutes les tailles de table", () => {
    assert.ok(Object.values(reglages.bonus_fin.categories_tirees).every((n) => n >= 2), "« plusieurs » : deux titres au moins");
    assert.equal(reglages.bonus_fin.blinks_par_categorie, 1);
    assert.match(REGLE_FILANTS, /plusieurs titres tirés au sort donnent un Blink à leur premier\. Un seul par joueur/);
  });

  it("le texte court tient en 16 caractères, l’effet en 70", () => {
    for (const [id, o] of Object.entries(OBJET)) {
      assert.ok(o.court.length <= 16, `${id} : ${o.court.length} caractères`);
      assert.ok(o.effet.length <= 70, `${id} : ${o.effet.length} caractères`);
    }
  });
});
