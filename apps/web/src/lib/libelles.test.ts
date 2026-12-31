// Les textes d’objets du téléphone disent la même chose que le serveur : cible, nombres, longueurs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const { OBJET, MONTANTS, REGLE_FILANTS } = (await import(new URL("./libelles.ts", import.meta.url).href)) as typeof import("./libelles");
const serveur = new URL("../../../server/src/", import.meta.url);
const reglages = JSON.parse(readFileSync(new URL("moteur/reglages.json", serveur), "utf8")) as {
  objets: Record<string, { prix?: number; vol?: number; perte?: number }>;
  cases: { bleue: number; rouge: number; petite: number; cadeau_pieces_si_plein: number };
  navettes_ouvertes: number;
  bonus_fin: { categories_tirees: Record<string, number>; blinks_par_categorie: number };
  attractions: { tournesol: { prix: number }; pousses: { peage: number; stades: number[] }; lunette: { prix: number }; pie: { vol: number; supplement_blink: number }; cueillette: { pommes: number; par_pomme: number }; crepuscule: { facteur: number } };
};
const mots = (t: string) => t.split(/[\s\u00A0]+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;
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
    assert.ok(OBJET.peau_de_banane.effet.includes(`${reglages.objets["peau_de_banane"]?.perte} pièces perdues`));
    const [, mini, maxi] = /rng\.entier\((\d+), (\d+)\)/.exec(moduleServeur("peau_de_banane")) ?? [];
    assert.ok(OBJET.peau_de_banane.effet.includes(`${mini} à ${maxi} cases`));
    assert.doesNotMatch(OBJET.graine.effet, /\d/, "le péage d’une Pousse change : son montant se lit ailleurs");
  });

  it("les montants des cases, dits par la carte du téléphone, sont ceux des réglages", () => {
    const { cases: c, attractions: a, objets: o } = reglages;
    assert.deepEqual({ ...MONTANTS }, {
      bleue: c.bleue, rouge: c.rouge, petite: c.petite, cadeauSiPlein: c.cadeau_pieces_si_plein, graine: o["graine"]?.prix, peage: a.pousses.peage, stades: a.pousses.stades, banane: o["peau_de_banane"]?.perte,
      lunette: a.lunette.prix, pieVol: a.pie.vol, pieBlinkEnPlus: a.pie.supplement_blink, pommes: a.cueillette.pommes, parPomme: a.cueillette.par_pomme, tournesol: a.tournesol.prix, soir: a.crepuscule.facteur, navettesParTour: reglages.navettes_ouvertes,
    });
  });

  it("la phrase des Blinks filants reste vraie à toutes les tailles de table", () => {
    assert.ok(Object.values(reglages.bonus_fin.categories_tirees).every((n) => n === 3), "« trois titres »");
    assert.equal(reglages.bonus_fin.blinks_par_categorie, 1);
    assert.match(REGLE_FILANTS, /trois titres tirés au sort donnent chacun un Blink\. Le premier en a déjà un\u00A0\? Il va au suivant\./);
  });

  it("le texte court tient en 16 caractères, l’effet en 12 mots, le conseil en une phrase courte", () => {
    for (const [id, o] of Object.entries(OBJET)) {
      assert.ok(o.court.length <= 16, `${id} : ${o.court.length} caractères`);
      assert.ok(mots(o.effet) <= 12, `${id} : ${mots(o.effet)} mots`);
      assert.ok(o.effet.length <= 70, `${id} : ${o.effet.length} caractères`);
      assert.ok(mots(o.quand) <= 13 && /[.]$/.test(o.quand), `${id} : « ${o.quand} »`);
    }
  });
});
