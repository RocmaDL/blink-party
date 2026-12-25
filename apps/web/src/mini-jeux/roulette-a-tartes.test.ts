// « La roulette à tartes » au téléphone : ce qu’un appui prépare, le message envoyé, le pari modifiable, la réaction.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { JoueurRoulette, VerdictRoulette } from "@blink/shared";
import type { VueJeu } from "./roulette-a-tartes/logique";

const m = (await import(new URL("./roulette-a-tartes/logique.ts", import.meta.url).href)) as typeof import("./roulette-a-tartes/logique");

const joueur = (joueurId: string, s: Partial<JoueurRoulette> = {}): JoueurRoulette => ({ joueurId, vies: 2, viesMax: 2, points: 0, gadgets: [], ficele: false, tartes: 0, serie: null, ...s });
const vue = (s: Partial<VueJeu> = {}): VueJeu => {
  const moi = s.moi ?? joueur("moi", { gadgets: ["loupe", "ficelle", "loupe"] });
  return { etape: "jeu", mode: "choix", manche: { numero: 1, titre: "Manche 1" }, coup: 7, actifId: "moi", moi, aMoi: true, cibles: ["tom", "lea", "moi"], vu: null, pari: null, peutParier: false, finA: 0, dureeMs: 0, gain: 0, joueurs: [moi, joueur("tom"), joueur("lea")], cibleId: null, gadget: null, doubleCreme: false, verdict: null, gainSoi: 50, ...s };
};
const nom = (id: string) => ({ moi: "Inès", tom: "Tom", lea: "Léa" })[id] ?? id;
const verdict = (s: Partial<VerdictRoulette>): VerdictRoulette => ({ projectile: "tarte", tireurId: "tom", cibleId: "lea", degats: 1, elimine: false, rejoue: false, gains: [], paris: [], revenantId: null, ...s });
const reagir = (s: Partial<VerdictRoulette>, v: Partial<VueJeu> = {}) => {
  const r = m.reaction(vue({ mode: "verdict", aMoi: false, verdict: verdict(s), ...v }), nom);
  assert.ok(r);
  return r;
};

describe("La roulette à tartes : viser", () => {
  it("rien de touché : le bouton du bas ne fait rien", () => {
    assert.equal(m.actionPrete(m.RIEN, vue(), nom).message, null);
  });

  it("un joueur touché : son nom sur le bouton, le coup dans le message", () => {
    const a = m.actionPrete(m.toucherCible(m.RIEN, vue(), "tom"), vue(), nom);
    assert.deepEqual(a.message, { coup: 7, cible: "tom" });
    assert.equal(a.bouton, "Viser Tom");
  });

  it("moi : le bouton le dit autrement", () => {
    const a = m.actionPrete(m.toucherCible(m.RIEN, vue(), "moi"), vue(), nom);
    assert.deepEqual(a.message, { coup: 7, cible: "moi" });
    assert.equal(a.bouton, "Je me vise");
  });

  it("deux loupes sont deux boutons, et toucher deux fois repose le gadget", () => {
    const s = m.toucherGadget(m.RIEN, 2);
    assert.deepEqual(m.actionPrete(s, vue(), nom).message, { coup: 7, gadget: "loupe" });
    assert.deepEqual(m.toucherGadget(s, 2), m.RIEN);
  });

  it("la ficelle demande une victime, jamais moi", () => {
    const s = m.toucherGadget(m.RIEN, 1);
    assert.equal(m.actionPrete(s, vue(), nom).message, null);
    assert.deepEqual(m.actionPrete(m.toucherCible(s, vue(), "lea"), vue(), nom).message, { coup: 7, gadget: "ficelle", victime: "lea" });
    assert.deepEqual(m.actionPrete(m.toucherCible(s, vue(), "moi"), vue(), nom).message, { coup: 7, cible: "moi" });
  });

  it("un autre gadget préparé est reposé quand on vise", () => {
    assert.deepEqual(m.toucherCible(m.toucherGadget(m.RIEN, 0), vue(), "tom"), { gadget: null, cible: "tom" });
  });

  it("une nouvelle vue sans cette cible ni ce gadget vide le choix", () => {
    assert.deepEqual(m.selectionValide({ gadget: null, cible: "tom" }, vue({ cibles: ["lea", "moi"] })), m.RIEN);
    assert.deepEqual(m.selectionValide({ gadget: 2, cible: null }, vue({ moi: joueur("moi", { gadgets: ["loupe"] }) })), m.RIEN);
  });
});

describe("La roulette à tartes : parier", () => {
  it("le pari touché s’affiche tout de suite, puis celui du serveur l’emporte", () => {
    assert.equal(m.pariMontre(null, null), null);
    assert.equal(m.pariMontre(null, { valeur: "tarte", avant: null }), "tarte");
    assert.equal(m.pariMontre("tarte", { valeur: "confettis", avant: "tarte" }), "confettis");
    assert.equal(m.pariMontre("confettis", { valeur: "confettis", avant: "tarte" }), "confettis");
  });

  it("dit à un éliminé ce qu’il lui manque, et s’il ne peut plus revenir", () => {
    assert.match(m.phraseRetour(0, 3), /3 paris justes/);
    assert.match(m.phraseRetour(1, 3), /2 paris justes/);
    assert.match(m.phraseRetour(2, 3), /un pari juste/);
    assert.match(m.phraseRetour(null, 3), /plus revenir/);
  });
});

describe("La roulette à tartes : la réaction", () => {
  it("une tarte sur moi : ton de perte, vies perdues, qui a tiré", () => {
    const r = reagir({ cibleId: "moi", degats: 2 });
    assert.equal(r.image, "creme");
    assert.equal(r.ton, "perte");
    assert.match(r.texte, /Signé Tom\. Deux vies en moins\./);
    assert.match(reagir({ cibleId: "moi", elimine: true }).texte, /dernière vie/);
  });

  it("des confettis sur moi, tirés par moi : je rejoue, sauf si le jeu a visé à ma place", () => {
    assert.match(reagir({ projectile: "confettis", cibleId: "moi", tireurId: "moi", rejoue: true }).texte, /Tu rejoues/);
    assert.doesNotMatch(reagir({ projectile: "confettis", cibleId: "moi", tireurId: "moi", rejoue: false }).texte, /rejoues/);
  });

  it("mon pari se lit dans le titre, sauf quand le tir est pour moi", () => {
    const juste = [{ joueurId: "moi", juste: true }];
    assert.equal(reagir({ paris: juste }).pari, null);
    assert.equal(reagir({ paris: juste, cibleId: "moi" }).pari, "Ton pari était juste.");
    assert.notEqual(reagir({ paris: juste }).titre, reagir({ paris: [{ joueurId: "moi", juste: false }] }).titre);
  });

  it("je reviens : c’est la nouvelle, même si je n’ai ni tiré ni été visé", () => {
    assert.equal(reagir({ revenantId: "moi" }).image, "retour");
  });

  it("la même vue reçue deux fois dit la même phrase", () => {
    assert.deepEqual(reagir({ cibleId: "moi" }), reagir({ cibleId: "moi" }));
  });
});

describe("La roulette à tartes : vibrer", () => {
  it("à mon tour, mais pas au retour de mon propre gadget", () => {
    assert.ok(m.vibrationPour(vue(), vue({ mode: "charge", actifId: "tom", aMoi: false })));
    assert.equal(m.vibrationPour(vue(), vue({ mode: "gadget", aMoi: false })), null);
  });

  it("quand on me vise et quand la tarte arrive, une fois", () => {
    const tir = vue({ mode: "tir", actifId: "tom", aMoi: false, cibleId: "moi" });
    assert.ok(m.vibrationPour(tir, vue({ actifId: "tom", aMoi: false })));
    assert.equal(m.vibrationPour(tir, tir), null);
    assert.ok(m.vibrationPour(vue({ mode: "verdict", aMoi: false, verdict: verdict({ cibleId: "moi" }) }), tir));
  });

  it("jamais pour les autres", () => {
    assert.equal(m.vibrationPour(vue({ mode: "tir", actifId: "tom", aMoi: false, cibleId: "lea" }), null), null);
  });
});
