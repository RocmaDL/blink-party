import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EtatPublic, JoueurPublic } from "@blink/shared";

const m = (await import(new URL("./introduction.ts", import.meta.url).href)) as typeof import("./introduction");

function joueur(id: string, surcharge: Partial<JoueurPublic> = {}): JoueurPublic {
  return { id, pseudo: id, astre: "comete", couleur: "pomme", estBot: false, connecte: true, position: null, pieces: 0, blinks: 0, nbObjets: 0, rang: 1, effets: [], aAgi: false, tourArrivee: 1, ...surcharge };
}
function etat(phase: EtatPublic["phase"], joueurs: JoueurPublic[], surcharge: Partial<EtatPublic> = {}): EtatPublic {
  return { phase, joueurs, ordre: [], introduction: null, ...surcharge } as EtatPublic;
}

describe("calque « Qui commence ? »", () => {
  it("visible tant qu’un joueur n’a pas lancé", () => {
    assert.equal(m.calqueOrdreVisible(etat("ordre_passage", [joueur("a", { aAgi: true }), joueur("b")])), true);
  });
  it("masqué pendant la révélation (tous ont lancé) et une fois l’ordre fixé", () => {
    assert.equal(m.calqueOrdreVisible(etat("ordre_passage", [joueur("a", { aAgi: true }), joueur("b", { aAgi: true })])), false);
    assert.equal(m.calqueOrdreVisible(etat("ordre_passage", [joueur("a")], { ordre: ["a"] })), false);
  });
  it("masqué hors de la phase d’ordre", () => {
    assert.equal(m.calqueOrdreVisible(etat("tour_joueur", [joueur("a")])), false);
  });
});
