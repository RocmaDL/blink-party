import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { musiqueDeLaPage } = (await import(new URL("./musique-page.ts", import.meta.url).href)) as typeof import("./musique-page");
const base = { ecran: "jeu", sousPhase: null, pause: false } as const;

describe("musique de la page télé", () => {
  it("la présentation est en musique du début à la fin", () => {
    assert.equal(musiqueDeLaPage({ ...base, ecran: "lobby" }), "musique_lobby");
    assert.equal(musiqueDeLaPage({ ...base, ecran: "introduction" }), "musique_lobby");
  });
  it("un mini-jeu joue la musique qu’il déclare, jusqu’aux résultats", () => {
    const jeu = { ...base, ecran: "mini_jeu", musiqueMiniJeu: "musique_compte_juste" };
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "intro" }), "musique_compte_juste");
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "jeu" }), "musique_compte_juste");
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "resultats" }), null);
    assert.equal(musiqueDeLaPage({ ...jeu, musiqueMiniJeu: undefined, sousPhase: "jeu" }), null);
  });
  it("se tait pendant la pause d’un mini-jeu, et reprend après", () => {
    const jeu = { ...base, ecran: "mini_jeu", musiqueMiniJeu: "musique_compte_juste", sousPhase: "jeu" };
    assert.equal(musiqueDeLaPage({ ...jeu, pause: true }), null);
    assert.equal(musiqueDeLaPage({ ...jeu, pause: false }), "musique_compte_juste");
  });
  it("se tait sur le plateau", () => {
    assert.equal(musiqueDeLaPage(base), null);
  });
});
