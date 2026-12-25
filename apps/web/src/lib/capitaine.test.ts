import test from "node:test";
import assert from "node:assert/strict";
import type { EtatPublic } from "@blink/shared";
import { candidatsCapitaine, peutReprendre, phrasePause, PHRASE_PAUSE } from "./capitaine.ts";

const joueur = (id: string, plus: object = {}) => ({ id, pseudo: id.toUpperCase(), estBot: false, connecte: true, ...plus });
const etat = (pause: EtatPublic["pause"], capitaine: object = {}): EtatPublic =>
  ({ pause, capitaineId: "a", joueurs: [joueur("a", capitaine), joueur("b"), joueur("c", { connecte: false }), joueur("d", { estBot: true })] }) as unknown as EtatPublic;

test("le rang se donne à un vrai joueur connecté, jamais à soi", () => {
  assert.deepEqual(candidatsCapitaine(etat(null), "a").map((j) => j.id), ["b"]);
});

test("le Capitaine relance sa pause, les autres attendent", () => {
  const e = etat({ message: null, par: "capitaine" });
  assert.equal(peutReprendre(e, "a"), true);
  assert.equal(peutReprendre(e, "b"), false);
  assert.equal(phrasePause(e), "A relance quand vous êtes prêts.");
});

test("Capitaine coupé pendant sa pause : tout le monde peut relancer, et la phrase le dit", () => {
  const e = etat({ message: null, par: "capitaine" }, { connecte: false });
  assert.equal(peutReprendre(e, "b"), true);
  assert.match(phrasePause(e), /depuis un téléphone/);
});

test("une pause de dépannage ne se lève pas depuis un téléphone", () => {
  assert.equal(peutReprendre(etat({ message: null }), "a"), false);
  assert.equal(phrasePause(etat({ message: null })), PHRASE_PAUSE);
  assert.equal(phrasePause(etat({ message: "On remet le Blink." })), "On remet le Blink.");
  assert.equal(peutReprendre(etat(null), "a"), false);
});
