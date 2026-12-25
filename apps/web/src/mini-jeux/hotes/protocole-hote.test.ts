import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";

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

describe("SDK blink-hote.js : design", () => {
  it("à l’init, pose les jetons, la classe de la surface et la couleur du joueur, avant surInit", () => {
    const jetons = JSON.parse(readFileSync(new URL("../../composants/jetons.json", import.meta.url), "utf8")) as Record<string, string>;
    const proprietes = new Map<string, string>();
    const classes = new Set<string>();
    let ecouteur: (e: unknown) => void = () => {};
    const fenetre: Record<string, unknown> = {
      addEventListener: (_: string, f: typeof ecouteur) => (ecouteur = f),
      document: { documentElement: { style: { setProperty: (n: string, v: string) => proprietes.set(n, v) } }, body: { classList: { add: (c: string) => classes.add(c) } } },
    };
    fenetre.parent = fenetre;
    runInNewContext(readFileSync(new URL("../../../public/mini-jeux/sdk/blink-hote.js", import.meta.url), "utf8"), { window: fenetre, Date });
    let vuAuDebut = "";
    const hote = (fenetre.BlinkHote as { demarrer: (r: object) => { jeton: (n: string) => string } }).demarrer({ surInit: () => (vuAuDebut = proprietes.get("--c-nuit") ?? "") });
    assert.equal(hote.jeton("c-nuit"), "", "vide avant init");
    ecouteur({ source: fenetre, ports: [{ postMessage: () => {} }], data: { protocole: p.PROTOCOLE, type: "init", surface: "telephone", joueur: { couleur: "ciel" }, jetons } });
    assert.equal(vuAuDebut, "#0E1652");
    assert.equal(hote.jeton("c-nuit"), "#0E1652");
    assert.equal(hote.jeton("inconnu"), "");
    assert.equal(proprietes.get("--joueur"), jetons["j-ciel"]);
    assert.deepEqual([...classes], ["bp-tel"]);
  });
});
