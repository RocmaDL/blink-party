// Le ticket de pari : ce qu’on pose, ce qu’on mise, ce qu’on peut gagner, et le message envoyé.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { BaremePari, EtatPublic, PariPrive, SelectionPari } from "@blink/shared";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const T = (await importer("./tickets.ts")) as typeof import("./tickets");
const { GAIN_COMBINE_MAX, SELECTIONS_MAX } = await import("@blink/shared");

const bareme: BaremePari = { surTranche: 5, moitieFois: 1, chiffreFois: 5, serieDes: 3, serieBonus: 3 };
const de = (joueurId: string, tour = 4) => ({ tour, joueurId });
const s = (joueurId: string, choix: SelectionPari["choix"], tour = 4): SelectionPari => ({ ...de(joueurId, tour), choix });
const des = [{ ...de("lea"), enCours: true }, { ...de("tom"), enCours: false }, { ...de("nina", 5), enCours: false }];
const etat = { phase: "tour_joueur", tour: 4, joueurActifId: "lea" } as EtatPublic;
const pari = (ouvert: boolean) => ({ ouvert, surJoueurId: "lea", bareme, serie: 0, mien: null, passe: false, resultat: null }) as PariPrive;

describe("les dés proposés", () => {
  const avance = (...liste: ReturnType<typeof de>[]) => ({ des: liste, tickets: [], derniers: [] });

  it("le dé en cours d’abord, tant que ses paris sont ouverts", () => {
    assert.deepEqual(T.desProposes(etat, pari(true), avance(de("lea"), de("tom"))).map((d) => [d.joueurId, d.enCours]), [["lea", true], ["tom", false]]);
    assert.deepEqual(T.desProposes(etat, pari(true), avance(de("tom"))).map((d) => d.joueurId), ["lea", "tom"], "le serveur ne l’a pas encore mis dans la liste");
    assert.deepEqual(T.desProposes(etat, pari(false), avance(de("lea"), de("tom"))).map((d) => d.joueurId), ["tom"], "le dé est parti");
    assert.deepEqual(T.desProposes(etat, null, undefined), []);
  });

  it("le même joueur à la manche suivante n’est pas le dé en cours", () => {
    assert.deepEqual(T.desProposes(etat, pari(true), avance(de("lea"), de("lea", 5))).map((d) => d.enCours), [true, false]);
  });
});

describe("poser des choix", () => {
  it("un choix par dé : le même se retire, un autre le remplace, le cinquième dé ne passe pas", () => {
    const un = T.poser({}, de("lea"), "petit");
    assert.deepEqual(un, { "4:lea": "petit" });
    assert.deepEqual(T.poser(un, de("lea"), "6"), { "4:lea": "6" });
    assert.deepEqual(T.poser(un, de("lea"), "petit"), {});
    let plein: import("./tickets").Choisis = {};
    for (let i = 0; i < SELECTIONS_MAX; i++) plein = T.poser(plein, de(`j${i}`), "grand");
    assert.equal(T.complet(plein), true);
    assert.equal(T.poser(plein, de("de-trop"), "grand"), plein);
    assert.equal(T.poser(plein, de("j0"), "1")["4:j0"], "1", "on change encore un choix déjà posé");
  });

  it("le ticket suit l’ordre des dés, et perd un dé qui part", () => {
    const choisis = { "5:nina": "6", "4:lea": "petit" } as const;
    assert.deepEqual(T.selectionsDe(choisis, des), [s("lea", "petit"), s("nina", "6", 5)]);
    assert.deepEqual(T.selectionsDe(choisis, des.slice(1)), [s("nina", "6", 5)]);
  });
});

describe("la mise", () => {
  it("un jeton ne dépasse ni ma bourse ni le plafond d’un combiné", () => {
    assert.deepEqual(T.JETONS.map((j) => T.jetonPossible(j, 7, 1)), [true, true, false, true]);
    assert.deepEqual(T.JETONS.map((j) => T.jetonPossible(j, 40, 2)), [true, true, true, false], "« Tout » n’existe pas pour un combiné");
    assert.equal(T.miseDe("tout", 37, 1), 37);
    assert.equal(T.miseDe("tout", 37, 2), 10, "le jeton choisi avant le deuxième dé redescend au plafond");
    assert.equal(T.miseDe(10, 3, 1), 3);
  });
});

describe("le ticket", () => {
  const ticket = (selections: SelectionPari[], jeton: import("./tickets").Jeton = 5, pieces = 20, places = 6) => T.ticket(selections, jeton, pieces, des, bareme, places);

  it("seul sur le dé en cours : le pari du moment, avec son barème", () => {
    const t = ticket([s("lea", "petit")]);
    assert.deepEqual([t.mise, t.gain, t.combine, t.refus], [5, 5, false, null]);
    assert.deepEqual(t.action, { type: "parier", choix: "petit", mise: 5 });
    assert.equal(ticket([s("lea", "4")]).gain, 25);
  });

  it("seul sur un dé à venir, ou à plusieurs : un pari d’avance", () => {
    assert.deepEqual(ticket([s("tom", "4")]).action, { type: "parier_avance", selections: [s("tom", "4")], mise: 5 });
    const combine = ticket([s("lea", "petit"), s("tom", "grand")]);
    assert.deepEqual([combine.gain, combine.combine, combine.plafonne], [15, true, false], "2 × 2 fois la mise, moins la mise");
    assert.equal(combine.action?.type, "parier_avance");
    assert.match(T.phraseTicket(combine), /^Les deux doivent être justes, sinon rien\.$/);
  });

  it("le gain grandit à chaque choix, jusqu’au plafond, et le ticket le dit", () => {
    const gains = [[s("lea", "petit")], [s("lea", "petit"), s("tom", "grand")], [s("lea", "petit"), s("tom", "grand"), s("nina", "6", 5)]].map((x) => ticket(x, 1).gain);
    assert.deepEqual(gains, [1, 3, 23]);
    const gros = ticket([s("lea", "6"), s("tom", "6"), s("nina", "6", 5)], 10);
    assert.deepEqual([gros.gain, gros.plafonne], [GAIN_COMBINE_MAX, true]);
    assert.match(T.phraseTicket(gros), /Tout doit être juste, sinon rien\. 80\u00A0pièces au plus\./);
  });

  it("sans pièce : la mise offerte sur le dé en cours, et rien d’avance", () => {
    const offert = ticket([s("lea", "6")], 5, 0);
    assert.deepEqual([offert.offert, offert.mise, offert.gain, offert.refus], [true, 1, 5, null]);
    const avance = ticket([s("tom", "6")], 5, 0);
    assert.match(avance.refus!, /au moins une pièce/);
    assert.equal(avance.action, null);
  });

  it("vide, ou tous les tickets pris : il dit pourquoi rien ne part", () => {
    assert.match(ticket([]).refus!, /Touche un choix/);
    assert.match(ticket([s("tom", "6")], 5, 20, 0).refus!, /tous tes tickets/);
    assert.equal(ticket([s("lea", "6")], 5, 20, 0).refus, null, "le pari du moment ne prend pas de place");
  });
});

describe("« 2 ou plus »", () => {
  const ticket = (selections: SelectionPari[], jeton: import("./tickets").Jeton = 5, pieces = 20) => T.ticket(selections, jeton, pieces, des, bareme, 6);

  it("part seul sur le dé en cours, et dit qu’il n’allonge pas la série", () => {
    const t = ticket([s("lea", "sur")], 10);
    assert.deepEqual([t.gain, t.refus, t.action], [2, null, { type: "parier", choix: "sur", mise: 10 }]);
    assert.match(T.phraseTicket(t), /garde ta série sans l’allonger/);
  });

  it("jamais d’avance ni dans un combiné, jamais sous sa mise : le ticket dit pourquoi", () => {
    for (const refuse of [ticket([s("tom", "sur")]), ticket([s("lea", "sur"), s("tom", "petit")])]) {
      assert.match(refuse.refus!, /se joue seul, sur le dé en cours/);
      assert.equal(refuse.action, null);
    }
    assert.deepEqual([ticket([s("lea", "sur")], 1).refus, ticket([s("lea", "sur")], 1).action], ["Ce pari demande 5\u00A0pièces au moins.", null]);
  });

  it("le bouton s’éteint quand il ne sert à rien, et dit pourquoi", () => {
    const offre = (choisis: import("./tickets").Choisis, pieces: number) => { const { possible, note } = T.offreSur(choisis, de("lea"), pieces, bareme); return [possible, note]; };
    assert.deepEqual(offre({}, 13), [true, "+1 pour 5"]);
    assert.deepEqual(offre({ "4:lea": "6" }, 13), [true, "+1 pour 5"], "il remplace un autre choix du même dé");
    assert.deepEqual(offre({ "4:tom": "6" }, 13), [false, "se joue seul"]);
    assert.deepEqual(offre({}, 4), [false, "dès 5\u00A0pièces"]);
  });
});

describe("mes tickets", () => {
  const t = (...etats: import("./tickets").EtatSelection[]) => ({ selections: etats.map((etat, i) => ({ ...s(`j${i}`, "petit"), etat })) });

  it("un ticket dit où il en est, dé par dé", () => {
    assert.equal(T.phraseEtatTicket(t("attente", "attente")), "Encore 2\u00A0dés");
    assert.equal(T.phraseEtatTicket(t("juste", "attente")), "1\u00A0juste, encore 1\u00A0dé");
    assert.equal(T.phraseEtatTicket(t("juste", "faux", "attente")), "Raté");
    assert.equal(T.phraseEtatTicket(t("annule", "attente")), "Encore 1\u00A0dé", "un dé annulé ne compte plus");
  });

  it("le résultat fête un gain, console une perte, rend une mise", () => {
    const r = (x: Partial<import("./tickets").Regle>) => T.texteRegle({ id: "t", gagne: false, delta: 0, combine: false, ...x });
    assert.deepEqual([r({ gagne: true, delta: 35, combine: true }).titre, r({ gagne: true, delta: 35, combine: true }).delta], ["Combiné gagné\u00A0!", 35]);
    assert.equal(r({}).titre, "Raté");
    assert.match(r({ rendu: true }).detail, /ta mise revient/);
  });

  it("les noms des dés s’élident", () => {
    assert.equal(T.nomDuDe("Léa"), "Le dé de Léa");
    assert.equal(T.nomDuDe("Inès"), "Le dé d’Inès");
    assert.equal(T.etiquetteChoix("petit", "Léa", true), "Le dé de Léa, 1\u00A0à\u00A03, rend 2\u00A0fois la mise, posé");
  });
});
