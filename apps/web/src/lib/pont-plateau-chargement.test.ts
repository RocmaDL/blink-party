import { describe, it } from "node:test";
import assert from "node:assert/strict";

const { progressionBrute, sansRecul, SEUIL_PREPARATION } = (await import(new URL("./pont-plateau-chargement.ts", import.meta.url).href)) as typeof import("./pont-plateau-chargement");

const base = { connecte: true, telechargement: 0, pret: false, secondesPreparation: 0 };

describe("progression du chargement", () => {
  it("accueil : un cran seulement avant la connexion", () => {
    assert.ok(progressionBrute({ ...base, connecte: false }) < 0.1);
  });
  it("connecté : 10 %, téléchargement de 10 à 90 %", () => {
    assert.equal(progressionBrute(base), 0.1);
    assert.ok(Math.abs(progressionBrute({ ...base, telechargement: 0.5 }) - 0.5) < 1e-9);
    assert.ok(Math.abs(progressionBrute({ ...base, telechargement: 1 }) - SEUIL_PREPARATION) < 1e-9);
  });
  it("préparation : de 90 % vers 99 %, 100 % au pret", () => {
    const a = progressionBrute({ ...base, telechargement: 1, secondesPreparation: 1 });
    const b = progressionBrute({ ...base, telechargement: 1, secondesPreparation: 30 });
    assert.ok(a > 0.9 && a < b && b < 1);
    assert.equal(progressionBrute({ ...base, pret: true }), 1);
  });
  it("sansRecul : ne recule jamais, plafonne à 1", () => {
    assert.equal(sansRecul(0.6, 0.3), 0.6);
    assert.equal(sansRecul(0.6, 0.7), 0.7);
    assert.equal(sansRecul(0.6, 3), 1);
  });
});
