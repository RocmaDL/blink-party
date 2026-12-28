import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { musiqueDeLaPage } = (await import(new URL("./musique-page.ts", import.meta.url).href)) as typeof import("./musique-page");
const base = { ecran: "jeu", introduction: null, sousPhase: null, plateauPret: true } as const;

describe("musique de la page télé", () => {
  it("la présentation est en musique du début à la fin", () => {
    assert.equal(musiqueDeLaPage({ ...base, ecran: "lobby" }), "musique_lobby");
    assert.equal(musiqueDeLaPage({ ...base, ecran: "introduction", introduction: "regles" }), "musique_lobby");
    assert.equal(musiqueDeLaPage({ ...base, ecran: "introduction", introduction: "prets" }), "musique_lobby");
    // la visite : le plateau joue la sienne ; sans plateau, celle du lobby continue
    assert.equal(musiqueDeLaPage({ ...base, ecran: "introduction", introduction: "visite" }), null);
    assert.equal(musiqueDeLaPage({ ...base, ecran: "introduction", introduction: "visite", plateauPret: false }), "musique_lobby");
  });
  it("un mini-jeu joue la musique qu’il déclare, jusqu’aux résultats", () => {
    const jeu = { ...base, ecran: "mini_jeu", musiqueMiniJeu: "musique_compte_juste" };
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "intro" }), "musique_compte_juste");
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "jeu" }), "musique_compte_juste");
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "resultats" }), null);
    assert.equal(musiqueDeLaPage({ ...jeu, musiqueMiniJeu: undefined, sousPhase: "jeu" }), null);
  });
  it("se tait sur le plateau", () => {
    assert.equal(musiqueDeLaPage(base), null);
  });
});
