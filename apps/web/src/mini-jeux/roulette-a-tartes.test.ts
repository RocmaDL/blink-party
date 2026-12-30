// « La roulette à tartes » au téléphone : ce qu’un appui prépare, le message envoyé, le pari modifiable, la réaction.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { JoueurRoulette, VerdictRoulette, VueTeleRoulette } from "@blink/shared";
import type { VueJeu } from "./roulette-a-tartes/logique";

const m = (await import(new URL("./roulette-a-tartes/logique.ts", import.meta.url).href)) as typeof import("./roulette-a-tartes/logique");
const { IMPACT_MS, voixTartes } = (await import(new URL("./roulette-a-tartes/voix.ts", import.meta.url).href)) as typeof import("./roulette-a-tartes/voix");

const joueur = (joueurId: string, s: Partial<JoueurRoulette> = {}): JoueurRoulette => ({ joueurId, vies: 2, viesMax: 2, points: 0, gadgets: [], ficele: false, tartes: 0, serie: null, ...s });
const vue = (s: Partial<VueJeu> = {}): VueJeu => {
  const moi = s.moi ?? joueur("moi", { gadgets: ["loupe", "ficelle", "loupe"] });
  return { etape: "jeu", mode: "choix", manche: { numero: 1, titre: "Manche 1" }, coup: 7, actifId: "moi", moi, aMoi: true, cibles: ["tom", "lea", "moi"], vu: null, pari: null, peutParier: false, finA: 0, dureeMs: 0, gain: 0, joueurs: [moi, joueur("tom"), joueur("lea")], cibleId: null, cibleChoisie: false, gadget: null, doubleCreme: false, verdict: null, gainSoi: 100, gadgetsPermis: true, ...s };
};
const nom = (id: string) => ({ moi: "Inès", tom: "Tom", lea: "Léa" })[id] ?? id;
const verdict = (s: Partial<VerdictRoulette>): VerdictRoulette => ({ projectile: "tarte", tireurId: "tom", cibleId: "lea", degats: 1, elimine: false, rejoue: false, gains: [], paris: [], revenantId: null, ...s });
const reagir = (s: Partial<VerdictRoulette>, v: Partial<VueJeu> = {}) => {
  const r = m.reaction(vue({ mode: "verdict", aMoi: false, verdict: verdict(s), ...v }), nom);
  assert.ok(r);
  return r;
};

describe("La roulette à tartes : viser", () => {
  it("rien de touché : le bouton du bas ne fait rien", () => {
    assert.equal(m.actionPrete(m.RIEN, vue(), nom).message, null);
  });

  it("un joueur touché : son nom sur le bouton, le coup dans le message", () => {
    const a = m.actionPrete(m.toucherCible(m.RIEN, vue(), "tom"), vue(), nom);
    assert.deepEqual(a.message, { coup: 7, cible: "tom" });
    assert.equal(a.bouton, "Viser Tom");
  });

  it("moi : le bouton le dit autrement", () => {
    const a = m.actionPrete(m.toucherCible(m.RIEN, vue(), "moi"), vue(), nom);
    assert.deepEqual(a.message, { coup: 7, cible: "moi" });
    assert.equal(a.bouton, "Je me vise");
  });

  it("deux loupes sont deux boutons, et toucher deux fois repose le gadget", () => {
    const s = m.toucherGadget(m.RIEN, 2);
    assert.deepEqual(m.actionPrete(s, vue(), nom).message, { coup: 7, gadget: "loupe" });
    assert.deepEqual(m.toucherGadget(s, 2), m.RIEN);
  });

  it("la ficelle demande une victime, jamais moi", () => {
    const s = m.toucherGadget(m.RIEN, 1);
    assert.equal(m.actionPrete(s, vue(), nom).message, null);
    assert.deepEqual(m.actionPrete(m.toucherCible(s, vue(), "lea"), vue(), nom).message, { coup: 7, gadget: "ficelle", victime: "lea" });
    assert.deepEqual(m.actionPrete(m.toucherCible(s, vue(), "moi"), vue(), nom).message, { coup: 7, cible: "moi" });
  });

  it("un autre gadget préparé est reposé quand on vise", () => {
    assert.deepEqual(m.toucherCible(m.toucherGadget(m.RIEN, 0), vue(), "tom"), { gadget: null, cible: "tom" });
  });

  it("une nouvelle vue sans cette cible ni ce gadget vide le choix", () => {
    assert.deepEqual(m.selectionValide({ gadget: null, cible: "tom" }, vue({ cibles: ["lea", "moi"] })), m.RIEN);
    assert.deepEqual(m.selectionValide({ gadget: 2, cible: null }, vue({ moi: joueur("moi", { gadgets: ["loupe"] }) })), m.RIEN);
  });
});

describe("La roulette à tartes : la table", () => {
  it("de un à sept autres joueurs, chaque rangée est pleine et moi en bas", () => {
    for (let autres = 1; autres <= 7; autres++) {
      const cases = m.casesDeLaTable(autres);
      assert.equal(cases.length, autres + 1);
      const moi = cases.at(-1)!;
      for (let rang = 0; rang <= moi.rang; rang++) assert.equal(cases.filter((c) => c.rang === rang).reduce((s, c) => s + c.largeur, 0), 6, `${autres} autres, rangée ${rang}`);
      assert.equal(Math.max(...cases.map((c) => c.rang)), moi.rang);
    }
  });

  it("les yeux et le canon suivent un point, dans les deux sens", () => {
    assert.deepEqual([[5, 0], [-5, 1], [0, 4], [1, -6], [-5, -5], [5, -5]].map(([x, y]) => m.regardVers(x!, y!)), ["droite", "gauche", "bas", "haut", "haut-gauche", "haut-droite"]);
    // De −270 à 90 : pour viser en bas à gauche, le fût passe par le haut, pas à travers son affût.
    assert.deepEqual([[5, 0], [0, -5], [-5, 0], [-5, 5], [5, 5]].map(([x, y]) => m.viseeVers(x!, y!)), [0, -90, -180, -225, 45]);
  });
});

describe("La roulette à tartes : parier", () => {
  it("le pari touché s’affiche tout de suite, puis celui du serveur l’emporte", () => {
    assert.equal(m.pariMontre(null, null), null);
    assert.equal(m.pariMontre(null, { valeur: "tarte", avant: null }), "tarte");
    assert.equal(m.pariMontre("tarte", { valeur: "confettis", avant: "tarte" }), "confettis");
    assert.equal(m.pariMontre("confettis", { valeur: "confettis", avant: "tarte" }), "confettis");
  });

  it("dit à un éliminé ce qu’il lui manque, et s’il ne peut plus revenir", () => {
    assert.match(m.phraseRetour(0, 3), /3 paris justes/);
    assert.match(m.phraseRetour(1, 3), /2 paris justes/);
    assert.match(m.phraseRetour(2, 3), /un pari juste/);
    assert.match(m.phraseRetour(null, 3), /plus revenir/);
  });
});

describe("La roulette à tartes : le bandeau de qui parie", () => {
  const autre = (s: Partial<VueJeu>) => m.consignePari(vue({ actifId: "tom", aMoi: false, ...s }));

  it("dit ce que je fais pendant qu’un autre vise", () => {
    assert.equal(autre({}), "Toi, tu paries.");
    assert.equal(autre({ pari: "tarte" }), "Ton pari est pris.");
  });

  it("la cible est choisie : presse ceux qui n’ont pas parié, et eux seuls", () => {
    assert.match(autre({ cibleChoisie: true }), /^Vite, ton pari/);
    assert.equal(autre({ cibleChoisie: true, pari: "tarte" }), "La cible est choisie.");
  });

  it("nomme le gadget sous les cartes, où un long pseudo tient, jamais dans le bandeau", () => {
    const v = vue({ actifId: "tom", aMoi: false, mode: "gadget", gadget: { type: "loupe", victimeId: null, montre: null } });
    assert.equal(m.notePari(v, nom), `${nom("tom")} sort la loupe.`);
    assert.equal(m.consignePari(v), "Toi, tu paries.");
    assert.match(m.notePari(vue({ actifId: "tom", aMoi: false }), nom), /pari juste/);
    assert.match(m.notePari(vue({ actifId: "tom", aMoi: false, pari: "tarte" }), nom), /changer d’avis/);
  });

  it("ne dit jamais « Regarde la télé » : c’est le bandeau qui le dit", () => {
    for (const s of [{ mode: "charge" }, { mode: "tir", cibleId: "lea" }, { mode: "tir", cibleId: "moi" }, { cibleChoisie: true }] as Partial<VueJeu>[]) {
      const { titre, texte } = m.attente(vue({ actifId: "tom", aMoi: false, ...s }), nom);
      assert.ok(titre);
      assert.doesNotMatch(`${titre} ${texte}`, /Regarde la télé/);
    }
  });
});

describe("La roulette à tartes : la voix", () => {
  type Jeu = Extract<VueTeleRoulette, { etape: "jeu" }>;
  const tele = (s: Partial<Jeu>): Jeu => ({ etape: "jeu", mode: "choix", manche: { numero: 1, titre: "Manche 1" }, coup: 5, joueurs: [], actifId: "tom", cibleChoisie: false, charge: null, restants: 5, cibleId: null, gadget: null, doubleCreme: false, verdict: null, parieurs: [], attendus: 2, phrase: "", finA: 0, dureeMs: 60_000, ...s });
  const ids = (v: Partial<Jeu>, a: VueTeleRoulette | null) => voixTartes(tele(v), a).map((r) => r.id);

  it("annonce le résultat quand le projectile arrive, jamais avant", () => {
    for (const [projectile, id] of [["tarte", "tartes.tarte"], ["confettis", "tartes.confettis"]] as const) {
      const [r] = voixTartes(tele({ mode: "verdict", coup: 7, verdict: verdict({ projectile }) }), tele({ mode: "tir", coup: 6 }));
      assert.equal(r?.id, id);
      assert.equal(r?.dansMs, IMPACT_MS);
      assert.ok(IMPACT_MS >= 1_000);
    }
  });

  it("demande qui viser à un nouveau tireur, un tir sur deux ; à chaque tir de l’essai", () => {
    const fini = tele({ mode: "verdict", coup: 4, actifId: "lea" });
    assert.deepEqual(ids({}, fini), ["tartes.vise"]);
    assert.deepEqual(ids({ restants: 4 }, fini), []);
    assert.deepEqual(ids({ actifId: "lea" }, fini), []);
    const essai = { numero: 1, titre: "Essai" };
    assert.deepEqual(ids({ restants: 4, manche: essai }, { ...fini, manche: essai }), ["tartes.vise"]);
  });

  it("se tait au retour d’un gadget, sur une vue répétée et sur une télé rechargée", () => {
    assert.deepEqual(ids({}, tele({ mode: "gadget", coup: 4, actifId: "lea" })), []);
    assert.deepEqual(ids({}, tele({ actifId: "lea" })), []);
    assert.deepEqual(ids({}, null), []);
  });

  it("annonce la dernière manche une seule fois, à sa première charge", () => {
    const charge: Partial<Jeu> = { mode: "charge", manche: { numero: 2, titre: "Dernière fournée" } };
    assert.deepEqual(ids(charge, tele({ mode: "verdict", coup: 4 })), ["commun.derniere_manche"]);
    assert.deepEqual(ids({ ...charge, coup: 9 }, tele({ ...charge, mode: "verdict", coup: 8 })), []);
    assert.deepEqual(ids({ mode: "charge" }, { etape: "intro", regle: "" }), []);
  });
});

describe("La roulette à tartes : la réaction", () => {
  it("une tarte sur moi : ton de perte, vies perdues, qui a tiré", () => {
    const r = reagir({ cibleId: "moi", degats: 2 });
    assert.equal(r.image, "creme");
    assert.equal(r.ton, "perte");
    assert.match(r.texte, /Signé Tom\. Deux vies en moins\./);
    assert.match(reagir({ cibleId: "moi", elimine: true }).texte, /dernière vie/);
  });

  it("des confettis sur moi, tirés par moi : je rejoue, sauf si le jeu a visé à ma place", () => {
    assert.match(reagir({ projectile: "confettis", cibleId: "moi", tireurId: "moi", rejoue: true }).texte, /Tu rejoues/);
    assert.doesNotMatch(reagir({ projectile: "confettis", cibleId: "moi", tireurId: "moi", rejoue: false }).texte, /rejoues/);
  });

  it("mon pari se lit dans le titre, sauf quand le tir est pour moi", () => {
    const juste = [{ joueurId: "moi", juste: true }];
    assert.equal(reagir({ paris: juste }).pari, null);
    assert.equal(reagir({ paris: juste, cibleId: "moi" }).pari, "Ton pari était juste.");
    assert.notEqual(reagir({ paris: juste }).titre, reagir({ paris: [{ joueurId: "moi", juste: false }] }).titre);
  });

  it("je reviens : c’est la nouvelle, même si je n’ai ni tiré ni été visé", () => {
    assert.equal(reagir({ revenantId: "moi" }).image, "retour");
  });

  it("la même vue reçue deux fois dit la même phrase", () => {
    assert.deepEqual(reagir({ cibleId: "moi" }), reagir({ cibleId: "moi" }));
  });
});

describe("La roulette à tartes : vibrer", () => {
  it("à mon tour, mais pas au retour de mon propre gadget", () => {
    assert.ok(m.vibrationPour(vue(), vue({ mode: "charge", actifId: "tom", aMoi: false })));
    assert.equal(m.vibrationPour(vue(), vue({ mode: "gadget", aMoi: false })), null);
  });

  it("quand on me vise et quand la tarte arrive, une fois", () => {
    const tir = vue({ mode: "tir", actifId: "tom", aMoi: false, cibleId: "moi" });
    assert.ok(m.vibrationPour(tir, vue({ actifId: "tom", aMoi: false })));
    assert.equal(m.vibrationPour(tir, tir), null);
    assert.ok(m.vibrationPour(vue({ mode: "verdict", aMoi: false, verdict: verdict({ cibleId: "moi" }) }), tir));
  });

  it("jamais pour les autres", () => {
    assert.equal(m.vibrationPour(vue({ mode: "tir", actifId: "tom", aMoi: false, cibleId: "lea" }), null), null);
  });
});
