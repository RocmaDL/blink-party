import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EtatPublic } from "@blink/shared";

const C = (await import(new URL("./carte.ts", import.meta.url).href)) as typeof import("./carte");

const etat = (etape: string | null, a: string | null, b: string | null = "B0", caseBlink = "X", phase = "tour_joueur", tour = 1): EtatPublic =>
  ({ phase, tour, joueurActifId: "a", etape, joueurs: [{ id: "a", position: a }, { id: "b", position: b }], plateau: { caseBlink } }) as unknown as EtatPublic;
/** Joue une suite d’états et rend ce que la carte montre après chacun : position de a, de b, case du Blink. */
const jouer = (...etats: EtatPublic[]) => {
  let s = C.debuterSuivi(etats[0]!);
  return etats.map((e, i) => {
    if (i > 0) s = C.suivre(s, e);
    return [s.montre.positions.a, s.montre.positions.b, s.montre.caseBlink].join(" ");
  });
};

describe("carte du téléphone", () => {
  it("ne montre l’arrivée d’un pion qu’une fois les sauts joués par la télé", () => {
    assert.deepEqual(jouer(etat("de", "A0"), etat("deplacement", "A5"), etat("deplacement", "A5"), etat("fin", "A5")), ["A0 B0 X", "A0 B0 X", "A0 B0 X", "A5 B0 X"]);
  });

  it("à une bifurcation, le pion est déjà là où il choisit ; la suite attend de nouveau", () => {
    assert.deepEqual(jouer(etat("de", "A0"), etat("deplacement", "A2"), etat("route", "A2"), etat("deplacement", "A6"), etat("station", "A6")).map((x) => x.slice(0, 2)), ["A0", "A0", "A2", "A2", "A6"]);
  });

  it("un effet de case qui déplace un pion se voit après sa scène, pas avant ; l’arrivée sur la case, elle, se voit", () => {
    assert.deepEqual(jouer(etat("de", "A0"), etat("deplacement", "A5"), etat("case", "B0", "A5"), etat("fin", "B0", "A5")), ["A0 B0 X", "A0 B0 X", "A5 B0 X", "B0 A5 X"]);
  });

  it("le Blink ne change de place qu’à la fin de sa cérémonie, ou de l’événement qui le déplace", () => {
    assert.deepEqual(jouer(etat("deplacement", "A2"), etat("blink", "A2", "B0", "Y"), etat("deplacement", "A5", "B0", "Y"), etat("case", "A5", "B0", "Y")), [" B0 X", "A2 B0 X", "A2 B0 Y", "A5 B0 Y"]);
    assert.deepEqual(jouer(etat(null, "A2", "B0", "X", "annonce_tour", 2), etat(null, "A2", "B0", "Y", "annonce_tour", 2), etat("annonce", "A2", "B0", "Y", "tour_joueur", 2)), ["A2 B0 X", "A2 B0 X", "A2 B0 Y"]);
  });

  it("deux déplacements de suite dans la même étape : le second prouve que le premier est fini", () => {
    assert.deepEqual(jouer(etat("de", "A0"), etat("deplacement", "A2"), etat("deplacement", "A4")).map((x) => x.slice(0, 2)), ["A0", "A0", "A2"]);
  });

  it("retour en plein déplacement : le pion qui joue n’est pas montré à l’arrivée", () => {
    assert.deepEqual(jouer(etat("deplacement", "A5"), etat("case", "A5")), [" B0 X", "A5 B0 X"]);
  });

  it("un joueur qui arrive ou part ne fige pas la carte", () => {
    const deux = etat("choix", "A1");
    const trois = { ...deux, joueurs: [...deux.joueurs, { id: "c", position: "C0" }] } as EtatPublic;
    assert.equal(C.suivre(C.debuterSuivi(deux), trois).montre.positions.c, "C0");
  });

  it("la Lunette déplace le Blink : la carte attend la fin de la halte", () => {
    assert.deepEqual(jouer(etat("deplacement", "A2"), etat("attraction", "A2"), etat("attraction", "A2", "B0", "Y"), etat("deplacement", "A5", "B0", "Y"), etat("fin", "A5", "B0", "Y")), [" B0 X", "A2 B0 X", "A2 B0 X", "A2 B0 Y", "A5 B0 Y"]);
  });

  it("la Citerne, le Tournesol et les Pousses changent après la scène de la télé, même quand un pion repart", () => {
    const avec = (e: EtatPublic, citerne: number) => ({ ...e, plateau: { ...e.plateau, citerne, tournesol: { cote: "est", prix: 5 }, pousses: [{ caseId: "P1", joueurId: "b", stade: 1, peage: 3 }] } }) as EtatPublic;
    let s = C.debuterSuivi(avec(etat("de", "A0"), 10));
    assert.deepEqual(s.montre.decor, { tournesol: "est", citerne: 10, pousses: [{ caseId: "P1", joueurId: "b", stade: 1, peage: 3 }] });
    const lus = [avec(etat("deplacement", "A2"), 10), avec(etat("deplacement", "A4"), 13), avec(etat("case", "A4"), 13), avec(etat("fin", "A4"), 13)].map((e) => (s = C.suivre(s, e)).montre.decor.citerne);
    assert.deepEqual(lus, [10, 10, 13, 13]);
    assert.deepEqual(C.debuterSuivi(etat("de", "A0")).montre.decor, { tournesol: null, citerne: 0, pousses: [] }, "serveur plus ancien");
  });

  it("distance par la route que le Tournesol ouvre", () => {
    const p = { liens: [{ de: "C0", vers: "E", aiguillage: "est" as const }, { de: "C0", vers: "O", aiguillage: "ouest" as const }, { de: "O", vers: "X" }, { de: "X", vers: "E" }] };
    assert.equal(C.distance(p, "C0", "E", [], "est"), 1);
    assert.equal(C.distance(p, "C0", "E", [], "ouest"), 3);
    assert.equal(C.distance(p, "C0", "E", []), 1, "côté inconnu : les deux routes comptent");
  });

  it("distance au plus court, navettes à quai comprises", () => {
    const p = { liens: [{ de: "A", vers: "B" }, { de: "B", vers: "C" }, { de: "C", vers: "D" }, { de: "D", vers: "A" }, { de: "A", vers: "D", navette: 2, sensUnique: true }] };
    assert.equal(C.distance(p, "A", "D", []), 3);
    assert.equal(C.distance(p, "A", "D", [2]), 1);
    assert.equal(C.distance(p, "A", "A", []), 0);
    assert.equal(C.distance(p, "A", "Z", []), null);
    assert.equal(C.distance(p, null, "D", []), null);
  });
});
