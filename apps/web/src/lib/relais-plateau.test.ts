import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EtatPublic, Evenement } from "@blink/shared";
import type { PontPlateau } from "./pont-plateau.ts";

const { creerRelaisPlateau } = (await import(new URL("./relais-plateau.ts", import.meta.url).href)) as typeof import("./relais-plateau");

function faussePont(pretAuDepart = true) {
  let pret = pretAuDepart;
  const appels: { type: string; donnees: unknown }[] = [];
  let auFini: ((ids: string[]) => void) | null = null;
  const auxPret = new Set<() => void>();
  const pont: PontPlateau = {
    envoyerConfig: (c) => void appels.push({ type: "config", donnees: c }),
    envoyerEtat: (e) => void appels.push({ type: "etat", donnees: e }),
    envoyerEvenements: (l) => void appels.push({ type: "evenements", donnees: l }),
    envoyerMiniJeu: () => undefined,
    surMiniJeuPret: () => () => undefined,
    surFini: (cb) => {
      auFini = cb;
      return () => {
        auFini = null;
      };
    },
    surPret: (cb) => {
      auxPret.add(cb);
      return () => auxPret.delete(cb);
    },
    surErreur: () => () => undefined,
    estPret: () => pret,
    detruire: () => undefined,
  };
  return { pont, appels, recharge: () => {
    pret = true;
    auxPret.forEach((cb) => cb());
  }, fini: (ids: string[]) => auFini?.(ids), ecoute: () => auFini !== null };
}

const etat = (tour: number) => ({ phase: "tour_joueur", tour }) as unknown as EtatPublic;
const evt = (id: string): Evenement => ({ id, tour: 1, type: "message", texte: id }) as Evenement;

describe("relais du plateau", () => {
  it("masquee_puis_visible_sans_recharger : un seul pont, l’état courant est renvoyé au retour", () => {
    const m = faussePont();
    const r = creerRelaisPlateau({ pont: m.pont, config: { niveau: "auto" }, confirmer: () => undefined });
    r.majVisible(true);
    r.majEtat(etat(1));
    r.majVisible(false);
    r.majEtat(etat(2)); // pendant le mini-jeu, l’état continue d’arriver
    m.appels.length = 0;
    r.majVisible(true);
    assert.deepEqual(m.appels.map((a) => a.type), ["etat"]);
    assert.equal((m.appels[0]!.donnees as { tour: number }).tour, 2);
    // Rester visible ne renvoie rien de plus.
    r.majVisible(true);
    assert.equal(m.appels.length, 1);
  });

  it("retour_visible_a_l_heure : l’état renvoyé porte l’heure du retour, figée pendant une pause", (t) => {
    let ms = 1000;
    t.mock.method(performance, "now", () => ms);
    const m = faussePont();
    const r = creerRelaisPlateau({ pont: m.pont, config: { niveau: "auto" }, confirmer: () => undefined });
    const revenirApres = (etatRecu: EtatPublic, attente: number) => {
      r.majVisible(false);
      r.majEtat(etatRecu);
      ms += attente;
      m.appels.length = 0;
      r.majVisible(true);
      return (m.appels[0]!.donnees as EtatPublic).maintenantServeur;
    };
    assert.equal(revenirApres({ ...etat(1), maintenantServeur: 50_000 }, 9000), 59_000);
    assert.equal(revenirApres({ ...etat(1), maintenantServeur: 70_000, pause: {} } as unknown as EtatPublic, 9000), 70_000);
  });

  it("evenements_toujours_transmis_meme_masque : Godot acquitte aussi hors écran", () => {
    const m = faussePont();
    const r = creerRelaisPlateau({ pont: m.pont, config: { niveau: "auto" }, confirmer: () => undefined });
    r.majVisible(false);
    r.recevoir([evt("e1")]);
    assert.equal(m.appels.filter((a) => a.type === "evenements").length, 1);
  });

  it("fini_relaye_au_serveur : les ids arrivent à confirmer, une seule fois chacun", () => {
    const m = faussePont();
    const envoyes: string[][] = [];
    creerRelaisPlateau({ pont: m.pont, config: { niveau: "auto" }, confirmer: (ids) => envoyes.push(ids) });
    m.fini(["e1", "e2"]);
    m.fini(["e2", "e3"]);
    m.fini(["e1"]);
    assert.deepEqual(envoyes, [["e1", "e2"], ["e3"]]);
  });

  it("lots_relayes_dans_l_ordre : sans doublon, sans lot vide", () => {
    const m = faussePont();
    const r = creerRelaisPlateau({ pont: m.pont, config: { niveau: "auto" }, confirmer: () => undefined });
    r.recevoir([evt("e1"), evt("e2")]);
    r.recevoir([evt("e3")]);
    r.recevoir([evt("e2"), evt("e3")]);
    r.recevoir([]);
    const lots = m.appels.filter((a) => a.type === "evenements").map((a) => (a.donnees as Evenement[]).map((e) => e.id));
    assert.deepEqual(lots, [["e1", "e2"], ["e3"]]);
  });

  it("detruire_arrete_d_ecouter", () => {
    const m = faussePont();
    const r = creerRelaisPlateau({ pont: m.pont, config: { niveau: "auto" }, confirmer: () => undefined });
    assert.ok(m.ecoute());
    r.detruire();
    assert.equal(m.ecoute(), false);
  });

  it("rechargement_en_plein_lot : les lots non acquittés sont renvoyés dans l’ordre, les acquittés non", () => {
    const m = faussePont();
    const r = creerRelaisPlateau({ pont: m.pont, config: { niveau: "auto" }, confirmer: () => undefined });
    r.recevoir([evt("e1"), evt("e2")]);
    r.recevoir([evt("e3")]);
    m.fini(["e1"]);
    m.appels.length = 0;
    m.recharge(); // nouveau `pret` : le pont renvoie config et état, puis le relais rejoue
    const lots = m.appels.filter((a) => a.type === "evenements").map((a) => (a.donnees as Evenement[]).map((e) => e.id));
    assert.deepEqual(lots, [["e2"], ["e3"]]);
    m.fini(["e2", "e3"]);
    m.appels.length = 0;
    m.recharge();
    assert.equal(m.appels.length, 0);
  });

  for (const [cas, pretAuDepart] of [["plateau revenu après une longue panne", true], ["page rechargée pendant la panne", false]] as const) {
    it(`${cas} : les vieux lots sont acquittés sans être joués, les récents partent une fois`, (t) => {
      let ms = 1000;
      t.mock.method(performance, "now", () => ms);
      const m = faussePont(pretAuDepart);
      const confirmes: string[][] = [];
      const r = creerRelaisPlateau({ pont: m.pont, config: { niveau: "auto" }, confirmer: (ids) => confirmes.push(ids) });
      r.recevoir([evt("vieux1"), evt("vieux2")]);
      ms += 118_000;
      r.recevoir([evt("recent")]);
      ms += 5000;
      assert.deepEqual(confirmes, []);
      m.appels.length = 0;
      m.recharge();
      assert.deepEqual(confirmes, [["vieux1", "vieux2"]]);
      const lots = m.appels.filter((a) => a.type === "evenements").map((a) => (a.donnees as Evenement[]).map((e) => e.id));
      assert.deepEqual(lots, [["recent"]]);
    });
  }
});
