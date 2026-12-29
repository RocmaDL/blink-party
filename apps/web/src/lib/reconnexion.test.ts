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
    const base = { actif: true, definitif: false, enCours: false, salleOuverte: false, salleExiste: false };
    assert.equal(m.doitRelancerAuRetour(base), "joindre");
    assert.equal(m.doitRelancerAuRetour({ ...base, enCours: true }), "rien");
    assert.equal(m.doitRelancerAuRetour({ ...base, definitif: true }), "rien");
    assert.equal(m.doitRelancerAuRetour({ ...base, actif: false }), "rien");
  });

  it("au retour : une connexion fantôme est quittée puis rejointe", () => {
    const base = { actif: true, definitif: false, enCours: false, salleOuverte: true, salleExiste: true };
    assert.equal(m.doitRelancerAuRetour(base), "rien");
    assert.equal(m.doitRelancerAuRetour({ ...base, salleOuverte: false }), "quitter-puis-joindre");
  });

  it("au retour de veille : une connexion qui ne répond pas est morte, même si le téléphone la dit ouverte", async () => {
    const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
    let mortes = 0;
    m.sonder({ ping: (reponse) => void setTimeout(reponse, 5) }, () => (mortes += 1), 40);
    await pause(70);
    assert.equal(mortes, 0, "elle a répondu");
    m.sonder({ ping: () => {} }, () => (mortes += 1), 20);
    await pause(50);
    assert.equal(mortes, 1, "silence");
    m.sonder({ ping: () => { throw new Error("fermée"); } }, () => (mortes += 1), 20);
    await pause(50);
    assert.equal(mortes, 2, "déjà fermée");
    m.sonder({ ping: () => {} }, () => (mortes += 1), 20)();
    await pause(50);
    assert.equal(mortes, 2, "annulée : un second retour, ou la page qui se ferme");
  });

  it("une entrée sans réponse est abandonnée, et rendue si elle aboutit trop tard", async () => {
    assert.equal(await m.avantDelai(Promise.resolve("salle"), 50, () => assert.fail()), "salle");
    await assert.rejects(m.avantDelai(Promise.reject(new Error("complet")), 50, () => assert.fail()), /complet/);
    const tardives: string[] = [];
    await assert.rejects(m.avantDelai(new Promise<string>((r) => setTimeout(() => r("salle"), 40)), 10, (s) => tardives.push(s)), /ne répond pas/);
    await new Promise((r) => setTimeout(r, 60));
    assert.deepEqual(tardives, ["salle"], "on la quitte, au lieu d’y laisser un double");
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

  it("une salle fermée après le podium laisse le résultat à l’écran, une partie perdue non", () => {
    assert.equal(m.fermeeApresLePodium("introuvable", "podium"), true);
    assert.equal(m.fermeeApresLePodium("introuvable", "tour_joueur"), false);
    assert.equal(m.fermeeApresLePodium("introuvable", undefined), false);
    // Réseau coupé au podium : on se reconnecte, la partie n’est pas finie pour autant.
    assert.equal(m.fermeeApresLePodium("reconnexion", "podium"), false);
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

  it("partie complète (409) : reconnue, sans la confondre avec une panne passagère", () => {
    assert.equal(m.estPartiePleine({ code: 409 }), true);
    for (const e of [{ code: 524 }, { code: 4212 }, new Error("réseau"), null]) assert.equal(m.estPartiePleine(e), false);
    assert.equal(m.sansPlace("partie_pleine"), true);
    assert.equal(m.sansPlace("spectateur"), true);
    assert.equal(m.sansPlace("hors_phase"), false);
    assert.equal(m.sansPlace(undefined), false);
  });

  it("la vue d’un mini-jeu ne va qu’à ce mini-jeu", () => {
    const recue = { miniJeuId: "blind-test", vue: { etape: "jeu" } };
    assert.equal(m.vueDuMiniJeu(recue, "blind-test"), recue.vue);
    assert.equal(m.vueDuMiniJeu(recue, "balade-mystere"), null);
    assert.equal(m.vueDuMiniJeu(null, "balade-mystere"), null);
    // La télé garde la dernière vue le temps de fermer son rideau : le mini-jeu a déjà quitté l’état.
    assert.equal(m.vueDuMiniJeu(recue, undefined), recue.vue);
  });

  it("coupure : la page l’apprend tout de suite, sans attendre les essais du SDK", async () => {
    const { Room } = await import("@colyseus/sdk");
    // `handleReconnection` : ce que le SDK appelle quand la connexion tombe (code 1006).
    const tomber = (room: InstanceType<typeof Room>): number | null => {
      let recu: number | null = null;
      room.onLeave((code) => { recu = code; });
      Object.assign(room, { joinedAtTime: Date.now() - 60_000 });
      (room as unknown as { handleReconnection(code: number): void }).handleReconnection(1006);
      return recu;
    };
    const room = new Room("partie");
    m.reconnecterSoiMeme(room);
    assert.equal(tomber(room), 1006);
  });
});
