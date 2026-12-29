import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

const { musiqueDeLaPage } = (await import(new URL("./musique-page.ts", import.meta.url).href)) as typeof import("./musique-page");
const { MUSIQUE_BALADE, musiqueBalade } = (await import(new URL("../mini-jeux/balade-mystere/musique.ts", import.meta.url).href)) as typeof import("../mini-jeux/balade-mystere/musique");
const { musiqueBlind } = (await import(new URL("../mini-jeux/blind-test/musique.ts", import.meta.url).href)) as typeof import("../mini-jeux/blind-test/musique");
const base = { ecran: "jeu", sousPhase: null, pause: false } as const;

describe("musique de la page télé", () => {
  it("la présentation est en musique du début à la fin", () => {
    assert.equal(musiqueDeLaPage({ ...base, ecran: "lobby" }), "musique_lobby");
    assert.equal(musiqueDeLaPage({ ...base, ecran: "introduction" }), "musique_lobby");
  });
  it("un mini-jeu joue la musique qu’il déclare, résultats compris", () => {
    const jeu = { ...base, ecran: "mini_jeu", musiqueMiniJeu: "musique_compte_juste" };
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "intro" }), "musique_compte_juste");
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "jeu" }), "musique_compte_juste");
    assert.equal(musiqueDeLaPage({ ...jeu, sousPhase: "resultats" }), "musique_compte_juste");
    assert.equal(musiqueDeLaPage({ ...jeu, musiqueMiniJeu: undefined, sousPhase: "jeu" }), null);
  });
  it("les résultats et les récompenses ne sont jamais muets", () => {
    for (const musiqueMiniJeu of [undefined, null]) assert.equal(musiqueDeLaPage({ ...base, ecran: "mini_jeu", musiqueMiniJeu, sousPhase: "resultats" }), "musique_plateau");
    assert.equal(musiqueDeLaPage({ ...base, ecran: "recompenses" }), "musique_plateau");
  });
  it("jamais deux musiques : un mini-jeu joué par le plateau garde la sienne", () => {
    for (const sousPhase of ["intro", "jeu", "resultats"]) assert.equal(musiqueDeLaPage({ ...base, ecran: "mini_jeu", parLePlateau: true, sousPhase }), null);
  });
  it("une balade filmée garde le son de la rue ; la carte et l’attente ont la musique", () => {
    assert.equal(musiqueBalade({ etape: "jeu", mode: "devinette", son: true }), null);
    for (const vue of [null, { etape: "intro" }, { etape: "jeu", mode: "revelation" }, { etape: "resultats" }, { etape: "jeu", mode: "devinette", son: false }]) assert.equal(musiqueBalade(vue), MUSIQUE_BALADE);
  });
  it("aucune musique pendant qu’un extrait se prépare ou se joue", () => {
    for (const etape of ["annonce", "ecoute", "revelation"]) assert.equal(musiqueBlind({ etape }), null, etape);
    for (const etape of ["intro", "classement", "resultats"]) assert.notEqual(musiqueBlind({ etape }), null, etape);
  });
  it("chaque musique demandée existe dans le manifeste", async () => {
    const manifeste = JSON.parse(await readFile(new URL("../../public/son/manifeste.json", import.meta.url), "utf8")) as Record<string, unknown>;
    const registre = await readFile(new URL("../mini-jeux/index.ts", import.meta.url), "utf8");
    const demandees = [MUSIQUE_BALADE, musiqueBlind({ etape: "intro" }) as string, ...[...registre.matchAll(/musique: "([^"]+)"/g)].map((m) => m[1] as string)];
    assert.ok(demandees.length >= 5);
    for (const cle of demandees.flatMap((m) => m.split("+"))) assert.ok(cle in manifeste, cle);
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
