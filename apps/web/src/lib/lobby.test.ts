import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { ligneEtatLobby, ligneReglagesLobby } = (await import(new URL("./lobby.ts", import.meta.url).href)) as typeof import("./lobby");

const { formaterHeure } = (await import(new URL("./format.ts", import.meta.url).href)) as typeof import("./format");

describe("ligne d’état du lobby", () => {
  it("annonce le nombre exact de joueurs manquants, avec les pluriels", () => {
    assert.equal(ligneEtatLobby(0, null), "Encore 3 joueurs pour décoller");
    assert.equal(ligneEtatLobby(1, null), "Encore 2 joueurs pour décoller");
    assert.equal(ligneEtatLobby(2, null), "Encore 1 joueur pour décoller");
  });

  it("permet au Capitaine de lancer dès trois joueurs", () => {
    assert.equal(ligneEtatLobby(3, "Camille"), "Camille peut lancer la partie");
    assert.equal(ligneEtatLobby(8, "Camille"), "Camille peut lancer la partie");
  });

  it("utilise le nom générique sans pseudo, sans heure de fin", () => {
    assert.equal(ligneEtatLobby(3, null), "Le Capitaine peut lancer la partie");
  });
});

describe("ligne des réglages du lobby", () => {
  const h1151 = new Date(2026, 11, 19, 11, 51).getTime();

  it("affiche la durée 60, 90 et 120", () => {
    assert.equal(ligneReglagesLobby(120, "fete", h1151), `120 min · Fête · fin vers ${formaterHeure(h1151)}`);
    assert.equal(ligneReglagesLobby(60, "fete", null), "60 min · Fête");
    assert.equal(ligneReglagesLobby(90, "fete", null), "90 min · Fête");
  });

  it("affiche Compétition", () => {
    assert.equal(ligneReglagesLobby(90, "competition", null), "90 min · Compétition");
  });

  it("prend Fête par défaut sans préréglage", () => {
    assert.equal(ligneReglagesLobby(60, undefined, null), "60 min · Fête");
  });

  it("met le plateau en tête quand il est connu", () => {
    assert.equal(ligneReglagesLobby(60, "fete", null, "Port-Brume"), "Port-Brume · 60 min · Fête");
    assert.equal(ligneReglagesLobby(60, "fete", null, null), "60 min · Fête", "une partie d’avant ce choix");
  });

  it("ajoute l’heure de fin quand elle est connue", () => {
    assert.equal(ligneReglagesLobby(60, "competition", h1151), `60 min · Compétition · fin vers ${formaterHeure(h1151)}`);
    assert.match(formaterHeure(h1151), /^11\u00a0h\u00a051$/);
  });
});
