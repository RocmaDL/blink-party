import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { BaremePari, EtatPrive, EtatPublic, MonPari, PariPrive, ResultatPari } from "@blink/shared";

const P = (await import(new URL("./calculs-pari.ts", import.meta.url).href)) as typeof import("./calculs-pari");

const bareme: BaremePari = { surTranche: 5, moitieFois: 1, chiffreFois: 5, serieDes: 3, serieBonus: 3 };
const mien: MonPari = { choix: "grand", mise: 5 };
const gagne: ResultatPari = { ...mien, gagne: true, delta: 8, bonus: 3 };
const pari = (surcharge: Partial<PariPrive> = {}): PariPrive => ({ ouvert: true, surJoueurId: "a", serie: 0, bareme, mien: null, passe: false, resultat: null, ...surcharge });
const etat = (surcharge: Partial<EtatPublic> = {}) => ({ phase: "tour_joueur", joueurActifId: "a", ...surcharge }) as EtatPublic;

describe("paris : quel écran", () => {
  const ecran = (p: Partial<PariPrive>, o: { rouvert?: boolean; resultatVu?: boolean } = {}) => P.ecranDuPari(pari(p), { rouvert: false, resultatVu: false, ...o });

  it("ouvert : on parie ; parié : la télé ; passé, ou fermé sans pari : l’attente habituelle", () => {
    assert.equal(ecran({}), "pari");
    assert.equal(ecran({ mien }), "mise");
    assert.equal(ecran({ passe: true }), "attente");
    assert.equal(ecran({ ouvert: false }), "attente");
    assert.equal(ecran({ ouvert: false, mien }), "mise", "le dé roule : rien d’autre à dire que « regarde la télé »");
  });

  it("on change de pari, ou on parie après avoir passé, tant que le dé n’est pas parti", () => {
    assert.equal(ecran({ mien }, { rouvert: true }), "pari");
    assert.equal(ecran({ passe: true }, { rouvert: true }), "pari");
    assert.equal(ecran({ mien, ouvert: false }, { rouvert: true }), "mise", "trop tard : l’ancien pari tient");
    assert.equal(ecran({ passe: true, ouvert: false }, { rouvert: true }), "attente");
  });

  it("le résultat ne s’affiche qu’une fois envoyé, puis laisse la place à l’attente", () => {
    assert.equal(ecran({ ouvert: false, mien, resultat: gagne }), "resultat");
    assert.equal(ecran({ ouvert: false, mien, resultat: gagne }, { resultatVu: true }), "attente");
  });

  it("rien à montrer si l’état public parle d’un autre joueur, d’une autre phase, ou de moi", () => {
    const prive = (joueurId: string) => ({ joueurId, pari: pari() }) as EtatPrive;
    assert.ok(P.pariAffichable(etat(), prive("b")));
    assert.equal(P.pariAffichable(etat({ joueurActifId: "c" }), prive("b")), null);
    assert.equal(P.pariAffichable(etat({ phase: "mini_jeu" }), prive("b")), null);
    assert.equal(P.pariAffichable(etat(), prive("a")), null, "jamais sur son propre dé");
    assert.equal(P.pariAffichable(etat(), { joueurId: "b" } as EtatPrive), null);
  });

  it("le téléphone attend une réponse jusqu’au pari ou à la passe, jamais en pause", () => {
    assert.equal(P.parisAttendus(etat(), pari()), true);
    assert.equal(P.parisAttendus(etat({ pause: { message: null } }), pari()), false);
    for (const p of [pari({ mien }), pari({ passe: true }), pari({ ouvert: false }), null]) assert.equal(P.parisAttendus(etat(), p), false);
  });

  it("le compteur de pièces reste figé du départ du dé jusqu’au résultat", () => {
    assert.equal(P.pariEnJeu(pari({ mien })), false, "tant que c’est ouvert, une pièce chipée se voit");
    assert.equal(P.pariEnJeu(pari({ mien, ouvert: false })), true);
    assert.equal(P.pariEnJeu(pari({ mien, ouvert: false, resultat: gagne })), false);
    assert.equal(P.pariEnJeu(pari({ ouvert: false })), false, "sans pari, rien à cacher");
    assert.equal(P.pariEnJeu(null), false);
  });
});

describe("paris : la mise", () => {
  it("au moins 1, au plus toutes ses pièces, et 1 offerte quand il n’en reste aucune", () => {
    assert.equal(P.miseAffichee(P.MISE_DE_DEPART, "d1", 13), 5);
    assert.equal(P.miseAffichee(P.MISE_DE_DEPART, "d1", 3), 3);
    assert.equal(P.miseAffichee(P.MISE_DE_DEPART, "d1", 0), 1);
    assert.deepEqual([P.reglerMise(0, 13), P.reglerMise(99, 13)].map((r) => r.mise), [1, 13]);
  });

  it("la mise voulue revient quand on a de nouveau assez de pièces", () => {
    const r = P.reglerMise(10, 40);
    assert.deepEqual([40, 7, 25].map((pieces) => P.miseAffichee(r, "d1", pieces)), [10, 7, 10]);
  });

  it("« Tout miser » ne vaut que pour ce dé, et suit mes pièces", () => {
    const r = { ...P.reglerMise(8, 40), toutSur: "4:a" };
    assert.equal(P.miseAffichee(r, "4:a", 40), 40);
    assert.equal(P.miseAffichee(r, "4:a", 31), 31, "neuf pièces chipées entre-temps");
    assert.equal(P.miseAffichee(r, "4:b", 40), 8, "au dé suivant, la mise d’avant");
  });

  it("l’appui long avance de 1, puis de 5 en 5 sur des nombres ronds", () => {
    let mise = 5;
    const vues = Array.from({ length: 10 }, (_, rang) => (mise = P.pasDeMise(mise, 1, rang)));
    assert.deepEqual(vues, [6, 7, 8, 9, 10, 11, 12, 15, 20, 25]);
    assert.deepEqual([P.pasDeMise(23, -1, 0), P.pasDeMise(23, -1, 7), P.pasDeMise(20, -1, 8)], [22, 20, 15]);
  });

  it("le presque sûr commence à une tranche, et jamais avec une mise offerte", () => {
    assert.deepEqual([4, 5, 13].map((mise) => P.surPossible(mise, 13, bareme)), [false, true, true]);
    assert.equal(P.surPossible(1, 0, { ...bareme, surTranche: 1 }), false);
  });
});

describe("paris : les mots", () => {
  it("la mise envoyée", () => {
    assert.equal(P.phraseMise(mien), "Tu as misé 5\u00A0pièces sur 4,\u00A05,\u00A06");
    assert.equal(P.phraseMise({ choix: "4", mise: 1 }), "Tu as misé 1\u00A0pièce sur le\u00A04");
    assert.equal(P.phraseMise({ choix: "sur", mise: 10 }), "Tu as misé 10\u00A0pièces sur 2\u00A0ou\u00A0plus");
    assert.equal(P.phraseMise({ choix: "petit", mise: 1, offert: true }), "Ta mise offerte est sur 1,\u00A02,\u00A03");
  });

  it("la série dit ce qui manque, et le bonus seulement quand la prochaine le rapporte", () => {
    assert.deepEqual([0, 1, 2, 3, 7].map((n) => P.phraseSerie(n, bareme)), ["3 d’affilée pour +3", "Encore 2 d’affilée pour +3", "La prochaine rapporte +3", "La prochaine rapporte +3", "La prochaine rapporte +3"]);
  });

  it("le résultat : gagné avec ou sans bonus, perdu, offert, rendu", () => {
    assert.deepEqual(P.texteResultat(gagne, 3), { titre: "Bien vu\u00A0!", delta: 8, detail: "5 du pari, 3 de la série", serie: "3 d’affilée" });
    assert.deepEqual(P.texteResultat({ ...gagne, delta: 5, bonus: 0 }, 1), { titre: "Bien vu\u00A0!", delta: 5, detail: null, serie: "1 bonne réponse" });
    assert.deepEqual(P.texteResultat({ choix: "sur", mise: 5, gagne: true, delta: 1, bonus: 0 }, 0), { titre: "Bien vu\u00A0!", delta: 1, detail: null, serie: null }, "le presque sûr n’ouvre pas de série");
    assert.deepEqual(P.texteResultat({ ...mien, gagne: false, delta: -5, bonus: 0 }, 0), { titre: "Raté", delta: -5, detail: null, serie: "Série à zéro" });
    assert.deepEqual(P.texteResultat({ choix: "4", mise: 1, offert: true, gagne: false, delta: 0, bonus: 0 }, 0), { titre: "Raté", delta: null, detail: "Ta mise était offerte, tu ne perds rien", serie: "Série à zéro" });
    assert.deepEqual(P.texteResultat({ ...mien, rendu: true, gagne: false, delta: 0, bonus: 0 }, 2), { titre: "Dé choisi", delta: null, detail: "Ta mise t’est rendue", serie: "2 d’affilée" });
  });

  it("le lecteur d’écran entend l’ouverture et le résultat, rien entre les deux", () => {
    assert.equal(P.annoncePari(pari(), "pari", "Léa"), "Tu peux parier sur le dé de Léa");
    assert.equal(P.annoncePari(pari({ mien }), "mise", "Léa"), "");
    assert.equal(P.annoncePari(pari({ ouvert: false, mien, resultat: gagne, serie: 3 }), "resultat", "Léa"), "Bien vu\u00A0! 8\u00A0pièces de plus. 5 du pari, 3 de la série. 3 d’affilée");
    assert.match(P.annoncePari(pari({ ouvert: false, mien, resultat: { ...mien, gagne: false, delta: -5, bonus: 0 } }), "resultat", "Léa"), /^Raté\. 5\u00A0pièces de moins/);
  });
});
