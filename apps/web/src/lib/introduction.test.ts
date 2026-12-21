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

describe("durée de lecture", () => {
  it("compte 2 s plus 0,35 s par mot", () => {
    assert.equal(m.compterMots("À ton tour, lance le dé."), 6);
    assert.equal(m.dureeLectureMs("un deux trois"), 3050);
  });
  it("ignore la ponctuation isolée et les espaces insécables", () => {
    assert.equal(m.compterMots("Case bleue\u00A0: des pièces."), 4);
  });
  it("les règles de la télé se lisent en 20 s", () => {
    const tout = [m.TITRE_REGLES_TELE, ...m.REGLES_TELE.map((r) => r.texte)].join(" ");
    assert.ok(m.dureeLectureMs(tout) <= m.DUREE_REGLES_MS, `${m.dureeLectureMs(tout)} ms`);
  });
  it("le résumé du téléphone tient en trois lignes", () => {
    assert.equal(m.REGLES_TEL.length, 3);
  });
});

describe("Tous prêts ?", () => {
  const e = etat("introduction", [joueur("a"), joueur("b"), joueur("c", { estBot: true }), joueur("d", { connecte: false }), joueur("e", { effets: ["retire"] })], { introduction: { etape: "prets", prets: ["a"] } });
  it("bots et absents comptent comme prêts, les retirés ne comptent pas", () => {
    assert.deepEqual(m.cartesPrets(e).map((c) => [c.joueur.id, c.pret]), [["a", true], ["b", false], ["c", true], ["d", true]]);
    assert.deepEqual(m.decomptePrets(e), { prets: 3, total: 4 });
  });
  it("reconnaît mon appui", () => {
    assert.equal(m.suisPret(e, "a"), true);
    assert.equal(m.suisPret(e, "b"), false);
  });
});

describe("calque « Qui joue en premier ? »", () => {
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

it("les durées des barres de temps suivent le rythme partagé du serveur", async () => {
  const { readFile } = await import("node:fs/promises");
  const rythme = JSON.parse(await readFile(new URL("../../../../packages/shared/src/rythme.json", import.meta.url), "utf8")) as { intro_regles: number; intro_prets_max: number; choix_max: number };
  const { DUREE_REGLES_MS, DUREE_PRETS_MS, DUREE_DE_ORDRE_MS } = m;
  assert.equal(DUREE_REGLES_MS, rythme.intro_regles * 1000);
  assert.equal(DUREE_PRETS_MS, rythme.intro_prets_max * 1000);
  assert.equal(DUREE_DE_ORDRE_MS, rythme.choix_max * 1000);
});
