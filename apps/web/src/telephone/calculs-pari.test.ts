// Le pari du moment : quand on l’attend, ce qui reste caché, ce qui se dit.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { BaremePari, EtatPrive, EtatPublic, PariPrive, ResultatPari } from "@blink/shared";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const C = (await importer("./calculs-pari.ts")) as typeof import("./calculs-pari");

const bareme: BaremePari = { surTranche: 5, moitieFois: 1, chiffreFois: 5, serieDes: 3, serieBonus: 3 };
const pari = (x: Partial<PariPrive> = {}): PariPrive => ({ ouvert: true, surJoueurId: "lea", serie: 0, bareme, mien: null, passe: false, resultat: null, ...x }) as PariPrive;
const etat = (x: Partial<EtatPublic> = {}) => ({ phase: "tour_joueur", tour: 4, joueurActifId: "lea", ...x }) as EtatPublic;
const prive = (x: Partial<EtatPrive> = {}) => ({ joueurId: "moi", pari: pari(), ...x }) as EtatPrive;

describe("paris : quand le téléphone attend une réponse", () => {
  it("rien à montrer si l’état public parle d’un autre joueur, d’une autre phase, ou de moi", () => {
    assert.ok(C.pariAffichable(etat(), prive()));
    assert.equal(C.pariAffichable(etat({ joueurActifId: "tom" }), prive()), null);
    assert.equal(C.pariAffichable(etat({ phase: "mini_jeu" }), prive()), null);
    assert.equal(C.pariAffichable(etat(), prive({ joueurId: "lea" })), null);
    assert.equal(C.pariAffichable(etat(), prive({ pari: undefined })), null);
  });

  it("jusqu’au pari ou à la passe, jamais en pause, ni quand un ticket d’avance répond déjà", () => {
    const attend = (p: PariPrive, x: Partial<EtatPrive> = {}, e = etat()) => C.parisAttendus(e, prive(x), p);
    assert.equal(attend(pari()), true);
    assert.equal(attend(pari({ mien: { choix: "petit", mise: 5 } })), false);
    assert.equal(attend(pari({ passe: true })), false);
    assert.equal(attend(pari({ ouvert: false })), false);
    assert.equal(attend(pari(), {}, etat({ pause: { depuisA: 0 } as unknown as EtatPublic["pause"] })), false);
    const ticket = (tour: number, ...ids: string[]) => ({ parisAvance: { des: [], derniers: [], tickets: [{ id: "t", mise: 1, gain: 1, annulable: true, selections: ids.map((joueurId) => ({ tour, joueurId, choix: "petit" as const, etat: "attente" as const })) }] } });
    assert.equal(attend(pari(), ticket(4, "lea")), false, "un ticket simple sur ce dé");
    assert.equal(attend(pari(), ticket(5, "lea")), true, "son dé de la manche suivante");
    assert.equal(attend(pari(), ticket(4, "lea", "tom")), true, "un combiné ne répond pas au pari du moment");
  });

  it("« C’est posé ! » s’efface au résultat, et ne reste jamais pour le dé suivant", () => {
    const mien = { choix: "petit" as const, mise: 5 };
    const pose = C.momentDuPari(etat(), pari({ mien }));
    assert.equal(C.momentDuPari(etat(), pari({ mien, ouvert: false })), pose, "le dé roule");
    const fini = C.momentDuPari(etat(), pari({ mien, ouvert: false, resultat: { gagne: true } as unknown as ResultatPari }));
    assert.notEqual(fini, pose, "le résultat est tombé");
    assert.notEqual(C.momentDuPari(etat({ joueurActifId: "tom" }), pari({ surJoueurId: "tom" })), pose, "le dé suivant");
    assert.notEqual(C.momentDuPari(etat({ tour: 5 }), pari()), pose, "le même joueur, un tour plus tard");
  });

  it("le compteur de pièces reste figé du départ du dé jusqu’au résultat", () => {
    const mien = { choix: "petit" as const, mise: 5 };
    assert.equal(C.pariEnJeu(null), false);
    assert.equal(C.pariEnJeu(pari({ mien })), false, "encore ouvert");
    assert.equal(C.pariEnJeu(pari({ mien, ouvert: false })), true);
    assert.equal(C.pariEnJeu(pari({ mien, ouvert: false, resultat: { gagne: true, delta: 5, bonus: 0 } as ResultatPari })), false);
  });
});

describe("paris : les mots", () => {
  it("la mise envoyée", () => {
    assert.equal(C.phraseMise({ choix: "grand", mise: 5 }), "5\u00A0pièces sur 4\u00A0à\u00A06");
    assert.equal(C.phraseMise({ choix: "4", mise: 1 }), "1\u00A0pièce sur le\u00A04");
    assert.equal(C.phraseMise({ choix: "4", mise: 1, offert: true }), "Ta mise offerte est sur le\u00A04");
  });

  it("la série dit ce qui manque, et le bonus seulement quand la prochaine le rapporte", () => {
    assert.deepEqual([0, 1, 2].map((n) => C.phraseSerie(n, bareme)), ["3 bonnes réponses d’affilée pour +3", "Encore 2 bonnes réponses d’affilée pour +3", "La prochaine bonne réponse rapporte +3"]);
  });

  it("le résultat : gagné avec ou sans bonus, perdu, offert, rendu, et ce qu’en dit le lecteur d’écran", () => {
    const r = (x: Partial<ResultatPari>) => ({ gagne: false, delta: 0, bonus: 0, ...x }) as ResultatPari;
    const gagne = C.texteResultat(r({ gagne: true, delta: 8, bonus: 3 }), 3);
    assert.deepEqual(gagne, { titre: "Bien vu\u00A0!", delta: 8, detail: "5 du pari, 3 de la série.", serie: "3 d’affilée" });
    assert.equal(C.direResultat(gagne), "Bien vu\u00A0! 8\u00A0pièces de plus. 5 du pari, 3 de la série. 3 d’affilée.");
    assert.equal(C.direResultat(C.texteResultat(r({ delta: -5 }), 0)), "Raté. 5\u00A0pièces de moins. Bien tenté.");
    assert.equal(C.texteResultat(r({ offert: true }), 0).delta, null);
    assert.deepEqual(C.texteResultat(r({ rendu: true }), 2), { titre: "Dé choisi", delta: null, detail: "Ta mise t’est rendue.", serie: "2 d’affilée" });
  });
});
