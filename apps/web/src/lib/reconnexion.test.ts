import assert from "node:assert/strict";
import { describe, it } from "node:test";

const m = (await import(new URL("./reconnexion.ts", import.meta.url).href)) as typeof import("./reconnexion");

describe("reconnexion", () => {
  it("planifie avec le rythme prévu puis plafonne", () => {
    assert.equal(m.attenteReconnexion(0), 800);
    assert.equal(m.attenteReconnexion(4), 6000);
    assert.equal(m.attenteReconnexion(99), 6000);
    assert.equal(m.attenteReconnexion(-3), 800);
  });

  it("« introuvable » n’est définitif qu’après le délai", () => {
    assert.equal(m.introuvableDefinitif(null, 100_000), false);
    assert.equal(m.introuvableDefinitif(1000, 1000 + m.DELAI_INTROUVABLE_MS - 1), false);
    assert.equal(m.introuvableDefinitif(1000, 1000 + m.DELAI_INTROUVABLE_MS), true);
  });

  it("au retour : pas de second joindre pendant qu’un est en cours", () => {
    const base = { actif: true, definitif: false, enCours: false, salleOuverte: false, salleExiste: false, minuteurArme: false };
    assert.equal(m.doitRelancerAuRetour(base), "joindre");
    assert.equal(m.doitRelancerAuRetour({ ...base, enCours: true }), "rien");
    assert.equal(m.doitRelancerAuRetour({ ...base, minuteurArme: true }), "rien");
    assert.equal(m.doitRelancerAuRetour({ ...base, definitif: true }), "rien");
    assert.equal(m.doitRelancerAuRetour({ ...base, actif: false }), "rien");
  });

  it("au retour : une connexion fantôme est quittée puis rejointe", () => {
    const base = { actif: true, definitif: false, enCours: false, salleOuverte: true, salleExiste: true, minuteurArme: false };
    assert.equal(m.doitRelancerAuRetour(base), "rien");
    assert.equal(m.doitRelancerAuRetour({ ...base, salleOuverte: false }), "quitter-puis-joindre");
  });

  it("le code 4001 est celui d’une reprise par un autre onglet", () => {
    assert.equal(m.CODE_FERMETURE_AUTRE_ONGLET, 4001);
  });

  it("le filtre anti-doublon ne rend que les nouveautés", () => {
    const vus = new Set<string>();
    assert.deepEqual(m.garderNeufs(vus, [{ id: "a" }, { id: "b" }]).map((e) => e.id), ["a", "b"]);
    assert.deepEqual(m.garderNeufs(vus, [{ id: "b" }, { id: "c" }]).map((e) => e.id), ["c"]);
    vus.clear();
    assert.deepEqual(m.garderNeufs(vus, [{ id: "a" }]).map((e) => e.id), ["a"]);
  });

  it("reconnaît le refus de jeton télé et garde le jeton par partie", () => {
    assert.equal(m.estRefusJetonTele({ code: 403 }), true);
    assert.equal(m.estRefusJetonTele({ code: 4212 }), false);
    assert.equal(m.estRefusJetonTele(null), false);
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    assert.equal(m.lireJetonTele(st, "AB12"), undefined);
    m.garderJetonTele(st, "AB12", "xyz");
    assert.equal(m.lireJetonTele(st, "AB12"), "xyz");
    assert.equal(m.lireJetonTele(st, "ZZ99"), undefined);
    assert.equal(m.lireJetonTele(null, "AB12"), undefined);
  });

  it("4001 : définitif seulement sans autre connexion récente de cet onglet", () => {
    const now = 100_000;
    assert.equal(m.quatre001Definitif({ debuts: [{ id: 1, t: now - 60_000 }], idCourant: 1, maintenant: now }), true);
    assert.equal(m.quatre001Definitif({ debuts: [], idCourant: null, maintenant: now }), true);
    // Autre tentative lancée par cet onglet juste avant ou après : course locale, pas un autre onglet.
    assert.equal(m.quatre001Definitif({ debuts: [{ id: 1, t: now - 5000 }, { id: 2, t: now - 5000 }], idCourant: 2, maintenant: now }), false);
    assert.equal(m.quatre001Definitif({ debuts: [{ id: 1, t: now - 1000 }, { id: 2, t: now - 500 }], idCourant: 1, maintenant: now }), false);
    // Une ancienne tentative hors fenêtre ne compte plus.
    assert.equal(m.quatre001Definitif({ debuts: [{ id: 1, t: now - 90_000 }, { id: 2, t: now - 2000 }], idCourant: 2, maintenant: now }), true);
  });
});
