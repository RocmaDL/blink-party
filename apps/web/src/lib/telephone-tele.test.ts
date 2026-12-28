import assert from "node:assert/strict";
import { test } from "node:test";
import { lireTelephoneMontre, retenirTelephoneMontre, suivreEtal } from "./telephone-tele.ts";

function stockage() {
  const m = new Map<string, string>();
  return { getItem: (c: string) => m.get(c) ?? null, setItem: (c: string, v: string) => void m.set(c, v) };
}

test("le téléphone est rangé par défaut, puis le choix est retenu", () => {
  const s = stockage();
  assert.equal(lireTelephoneMontre("", s), false);
  retenirTelephoneMontre(true, s);
  assert.equal(lireTelephoneMontre("", s), true);
});

test("l’adresse l’emporte sur le choix retenu", () => {
  const s = stockage();
  retenirTelephoneMontre(true, s);
  assert.equal(lireTelephoneMontre("?telephone=0", s), false);
  assert.equal(lireTelephoneMontre("?telephone=1", null), true);
});

test("un stockage interdit ne casse rien", () => {
  const interdit = { getItem: () => { throw new Error("interdit"); }, setItem: () => { throw new Error("interdit"); } };
  assert.equal(lireTelephoneMontre("", interdit), false);
  retenirTelephoneMontre(true, interdit);
});

/** File de la télé : les événements pas encore joués. */
const file = (...ids: string[]) => ids.map((id) => ({ id }));

test("l’étal reste devant tant que la télé n’a pas joué l’achat, même si le serveur a quitté la boutique", () => {
  let suivi = suivreEtal(null, "station", file("arrivee"));
  suivi = suivreEtal(suivi, "station", file("pieces", "objet"));
  suivi = suivreEtal(suivi, "deplacement", file("pieces", "objet", "pas"));
  assert.deepEqual(suivi, ["pieces", "objet"], "le serveur a avancé, pas la télé");
  suivi = suivreEtal(suivi, "deplacement", file("objet", "pas"));
  assert.deepEqual(suivi, ["objet"]);
});

test("l’achat joué, l’étal se referme encore : la suite du tour ne le retient pas", () => {
  const suivi = suivreEtal(suivreEtal(null, "station", file("pieces")), "deplacement", file("pas"));
  assert.deepEqual(suivi, [], "plus rien à jouer, mais le volet n’est pas passé");
  assert.deepEqual(suivreEtal(suivi, "deplacement", file("pas", "pas-2")), []);
});

test("ailleurs qu’à la boutique, rien ne range le téléphone ; une autre boutique recommence", () => {
  for (const etape of ["choix", "deplacement", "attraction", "case", "fin"] as const) assert.equal(suivreEtal(null, etape, file("a", "b")), null, etape);
  assert.deepEqual(suivreEtal([], "station", file("c")), ["c"]);
});

test("sans changement, le suivi garde sa référence (aucun rendu de plus)", () => {
  const suivi = suivreEtal(null, "station", file("a"));
  assert.equal(suivreEtal(suivi, "station", file("a")), suivi);
  assert.equal(suivreEtal(suivi, "deplacement", file("a", "b")), suivi);
});
