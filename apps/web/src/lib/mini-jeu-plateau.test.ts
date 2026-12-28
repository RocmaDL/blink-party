import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SituationMiniJeu } from "./mini-jeu-plateau";

const { partDuPlateau } = (await import(new URL("./mini-jeu-plateau.ts", import.meta.url).href)) as typeof import("./mini-jeu-plateau");
const ID = "roulette-a-tartes";
const part = (s: Partial<SituationMiniJeu> = {}) => partDuPlateau({ ecran: "mini_jeu", id: ID, sousPhase: "jeu", rendu: "godot", plateauPret: true, scenePrete: ID, ...s });

describe("mini-jeu joué par le plateau Godot", () => {
  it("scène dessinée : Godot est seul à l’écran", () => {
    assert.deepEqual(part(), { id: ID, visible: true, seul: true });
  });

  it("entraînement : la même scène que le vrai jeu", () => {
    assert.deepEqual(part({ sousPhase: "entrainement" }), { id: ID, visible: true, seul: true });
  });

  it("scène pas encore dessinée : la vue de secours, le plateau visible dessous", () => {
    assert.deepEqual(part({ scenePrete: null }), { id: ID, visible: true, seul: false });
    assert.deepEqual(part({ scenePrete: "autre" }).seul, false);
  });

  it("plateau absent ou en panne : la vue de secours seule", () => {
    assert.deepEqual(part({ plateauPret: false }), { id: ID, visible: false, seul: false });
  });

  it("intro et résultats restent à la page ; Godot se prépare pendant l’intro", () => {
    assert.deepEqual(part({ sousPhase: "intro" }), { id: ID, visible: true, seul: false });
    assert.deepEqual(part({ sousPhase: "resultats" }), { id: ID, visible: false, seul: false });
  });

  it("autre écran, autre rendu ou aucun mini-jeu : Godot rend le plateau", () => {
    const rien = { id: null, visible: false, seul: false };
    assert.deepEqual(part({ ecran: "jeu" }), rien);
    assert.deepEqual(part({ rendu: "react" }), rien);
    assert.deepEqual(part({ rendu: undefined }), rien);
    assert.deepEqual(part({ id: null }), rien);
  });
});
