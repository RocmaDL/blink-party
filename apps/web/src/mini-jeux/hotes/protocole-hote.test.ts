import assert from "node:assert/strict";
import { describe, it } from "node:test";

// Importé dynamiquement : Node exige l’extension .ts, pas TypeScript du projet.
const p = (await import(new URL("./protocole-hote.ts", import.meta.url).href)) as typeof import("./protocole-hote");

describe("protocole blink-hote/1 : lecture des messages du jeu", () => {
  it("accepte pret, envoyer, son et erreur bien formés", () => {
    assert.deepEqual(p.lireMessageJeu({ protocole: p.PROTOCOLE, type: "pret" }), { type: "pret" });
    assert.deepEqual(p.lireMessageJeu({ protocole: p.PROTOCOLE, type: "envoyer", message: { cible: 3 } }), { type: "envoyer", message: { cible: 3 } });
    assert.deepEqual(p.lireMessageJeu({ protocole: p.PROTOCOLE, type: "son", id: "piece_gain" }), { type: "son", id: "piece_gain" });
    assert.deepEqual(p.lireMessageJeu({ protocole: p.PROTOCOLE, type: "erreur", texte: "oups" }), { type: "erreur", texte: "oups" });
  });

  it("refuse une mauvaise version, un type inconnu et les formes absurdes", () => {
    for (const d of [null, 4, "x", [], {}, { type: "pret" }, { protocole: "blink-hote/2", type: "pret" }, { protocole: p.PROTOCOLE, type: "autre" }, { protocole: p.PROTOCOLE, type: "envoyer" }, { protocole: p.PROTOCOLE, type: "son", id: 3 }, { protocole: p.PROTOCOLE, type: "erreur", texte: 5 }]) {
      assert.equal(p.lireMessageJeu(d), null, JSON.stringify(d));
    }
  });

  it("refuse un message envoyer de plus de 2 Ko et tronque le texte d’erreur", () => {
    assert.equal(p.lireMessageJeu({ protocole: p.PROTOCOLE, type: "envoyer", message: "x".repeat(p.MESSAGE_MAX_OCTETS) }), null);
    assert.notEqual(p.lireMessageJeu({ protocole: p.PROTOCOLE, type: "envoyer", message: "x".repeat(1500) }), null);
    const e = p.lireMessageJeu({ protocole: p.PROTOCOLE, type: "erreur", texte: "e".repeat(3000) });
    assert.equal(e?.type === "erreur" && e.texte.length, p.TEXTE_ERREUR_MAX);
    assert.equal(p.lireMessageJeu({ protocole: p.PROTOCOLE, type: "erreur", texte: "e".repeat(5000) }), null); // enveloppe > 4 Ko
  });

  it("compte les octets, pas les caractères", () => {
    assert.equal(p.octets("é"), 4); // "é" entre guillemets : 2 + 2 octets
    assert.equal(p.octets(undefined), null);
  });
});

describe("limiteur de débit", () => {
  it("laisse passer 10 messages par seconde puis refuse, et repart à la seconde suivante", () => {
    let t = 1000;
    const l = p.limiteurDebit(10, () => t);
    const premiers = Array.from({ length: 12 }, () => l.permis());
    assert.equal(premiers.filter(Boolean).length, 10);
    t += 1000;
    assert.equal(l.permis(), true);
  });
});
