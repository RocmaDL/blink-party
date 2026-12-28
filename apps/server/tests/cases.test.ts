// Une case = un test : bleue, rouge, Blink, Station, Chaos (14 événements), Cadeau, Vol de Blink (attractions coupées).
// Citerne, Serre, Lunette, Pie et Cueillette : attractions.test.ts.
import { describe, expect, it } from "vitest";
import { REGISTRE_CASES } from "../src/cases/index.js";
import { REGISTRE_CHAOS } from "../src/cases/chaos/index.js";
import type { ReglagesChaos } from "../src/moteur/reglages.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { banc3, evenementsDe, installer, sansAttractions, type Banc } from "./aides.js";

function resoudre(banc: Banc, type: Parameters<typeof REGISTRE_CASES.get>[0], joueurId: string): void {
  const j = banc.partie.joueur(joueurId);
  banc.partie.transaction(() => REGISTRE_CASES.get(type)?.resoudre({ api: banc.partie.api, joueur: j, caseId: j.position ?? "A0" }));
}

describe("cases du plateau", () => {
  it("le registre contient les 8 types de case qui ont un effet à l’arrivée", () => {
    expect([...REGISTRE_CASES.keys()].sort()).toEqual(["bleue", "blink", "boutique", "cadeau", "chaos", "citerne", "rouge", "vol_blink"]);
  });

  it("bleue : +4 pièces", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 8 } });
    resoudre(banc, "bleue", "j1");
    expect(banc.partie.joueur("j1").pieces).toBe(12);
  });

  it("rouge : −2 pièces, jamais sous 0", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 8 }, j2: { pieces: 2 } });
    resoudre(banc, "rouge", "j1");
    resoudre(banc, "rouge", "j2");
    expect(banc.partie.joueur("j1").pieces).toBe(6);
    expect(banc.partie.joueur("j2").pieces).toBe(0);
    expect(banc.partie.joueur("j1").stats.casesRouges).toBe(1);
  });

  it("Blink : l’arrêt sans pièces suffisantes ne rapporte rien (l’effet bleu est suspendu)", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 8 } });
    resoudre(banc, "blink", "j1");
    expect(banc.partie.joueur("j1").pieces).toBe(8);
    expect(evenementsDe(banc, "message").some((e) => e.texte.includes("pas assez de pièces"))).toBe(true);
  });

  it("Station : l’arrêt rend le joueur présent et ouvre l’offre commune de 9 objets, 2 exemplaires chacun", () => {
    const banc = banc3();
    resoudre(banc, "boutique", "j1");
    const station = banc.partie.s.station;
    expect(station?.presents).toEqual(["j1"]);
    expect(station?.offres).toHaveLength(9);
    expect(station?.offres.every((o) => o.stock === 2)).toBe(true);
  });

  it("Cadeau : un objet gratuit ; inventaire plein : +3 pièces", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: [], pieces: 8 }, j2: { inventaire: ["bouclier", "bouclier", "bouclier"], pieces: 8 } });
    resoudre(banc, "cadeau", "j1");
    resoudre(banc, "cadeau", "j2");
    const j1 = banc.partie.joueur("j1");
    expect(j1.inventaire).toHaveLength(1);
    expect(REGLAGES.objets_gratuits).toContain(j1.inventaire[0]);
    expect(banc.partie.joueur("j2").inventaire).toHaveLength(3);
    expect(banc.partie.joueur("j2").pieces).toBe(11);
  });

  describe("Vol de Blink, quand les attractions sont coupées (sinon : la Pie)", () => {
    const sans = { partie: { reglages: sansAttractions() } };

    it("vole 1 Blink au premier s’il en a strictement plus, et le protège 2 tours", () => {
      const banc = banc3(sans);
      installer(banc, { j1: { blinks: 4 }, j2: { blinks: 1 } });
      resoudre(banc, "vol_blink", "j2");
      expect(banc.partie.joueur("j1").blinks).toBe(3);
      expect(banc.partie.joueur("j2").blinks).toBe(2);
      expect(banc.partie.joueur("j1").immuniteVol).toBe(2);
      expect(evenementsDe(banc, "blink_vole")).toHaveLength(1);
      // Un second voleur ne peut plus voler ce joueur : il touche la consolation.
      installer(banc, { j3: { blinks: 0, pieces: 8 } });
      resoudre(banc, "vol_blink", "j3");
      expect(banc.partie.joueur("j1").blinks).toBe(3);
      expect(banc.partie.joueur("j3").pieces).toBe(11);
    });

    it("rien à voler sans écart ou sans Blink : +3 pièces de consolation", () => {
      const banc = banc3(sans);
      installer(banc, { j1: { blinks: 1, pieces: 10 }, j2: { blinks: 1, pieces: 8 }, j3: { blinks: 0, pieces: 5 } });
      resoudre(banc, "vol_blink", "j2"); // égalité de Blinks avec le premier
      expect(banc.partie.joueur("j2").pieces).toBe(11);
      installer(banc, { j1: { blinks: 0 }, j2: { blinks: 0 }, j3: { blinks: 0 } });
      resoudre(banc, "vol_blink", "j3"); // le premier n’a aucun Blink
      expect(banc.partie.joueur("j3").pieces).toBe(8);
    });

    it("le premier lui-même touche la consolation", () => {
      const banc = banc3(sans);
      installer(banc, { j1: { blinks: 2, pieces: 10 } });
      resoudre(banc, "vol_blink", "j1");
      expect(banc.partie.joueur("j1").blinks).toBe(2);
      expect(banc.partie.joueur("j1").pieces).toBe(13);
    });
  });
});

describe("événements Chaos", () => {
  it("les 14 événements sont enregistrés et correspondent à reglages.json", () => {
    expect(REGISTRE_CHAOS.size).toBe(14);
    expect(REGLAGES.chaos.map((c) => c.id).sort()).toEqual([...REGISTRE_CHAOS.keys()].sort());
  });

  function chaos(banc: Banc, id: string, joueurId = "j1"): string {
    const params = REGLAGES.chaos.find((c) => c.id === id) as ReglagesChaos;
    const module = REGISTRE_CHAOS.get(id);
    if (!module) throw new Error(id);
    return banc.partie.transaction(() => module.resoudre({ api: banc.partie.api, joueur: banc.partie.joueur(joueurId), params }));
  }
  const pieces = (banc: Banc, id: string): number => banc.partie.joueur(id).pieces;

  it("Pluie de pièces +5, Facture −5 (jamais sous 0), Dette effacée +3", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 8 }, j2: { pieces: 3 } });
    chaos(banc, "pluie");
    expect(pieces(banc, "j1")).toBe(13);
    chaos(banc, "facture", "j2");
    expect(pieces(banc, "j2")).toBe(0);
    chaos(banc, "dette_effacee");
    expect(pieces(banc, "j1")).toBe(16);
  });

  it("Roulette à la tarte : +4 ou −6, jamais autre chose, sur 60 tirages avec les deux issues", () => {
    const issues = new Set<number>();
    for (let g = 1; g <= 60; g++) {
      const banc = banc3({ graine: g });
      installer(banc, { j1: { pieces: 20 } });
      chaos(banc, "tarte");
      issues.add(pieces(banc, "j1") - 20);
    }
    expect([...issues].sort((a, b) => a - b)).toEqual([-6, 4]);
  });

  it("Échange de pièces : variation plafonnée à 8 pour chacun", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 2 }, j2: { pieces: 40 }, j3: { pieces: 40 } });
    chaos(banc, "echange_pieces");
    expect(pieces(banc, "j1")).toBe(10);
    expect(pieces(banc, "j2") + pieces(banc, "j3")).toBe(72);
  });

  it("Tournée générale : 1 pièce à jusqu’à 4 autres, dans la limite de ses pièces", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 1 }, j2: { pieces: 5 }, j3: { pieces: 5 } });
    chaos(banc, "tournee");
    expect(pieces(banc, "j1")).toBe(0);
    expect(pieces(banc, "j2") + pieces(banc, "j3")).toBe(11);
  });

  it("Téléportation et Recul sont différés et n’activent pas la case d’arrivée", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A5", pieces: 8 } });
    chaos(banc, "recul");
    expect(banc.partie.deplacementsForces).toEqual([{ id: "j1", vers: "A2" }]);
    expect(banc.partie.joueur("j1").position).toBe("A5");
    chaos(banc, "teleport");
    expect(banc.partie.deplacementsForces).toHaveLength(2);
    expect(pieces(banc, "j1")).toBe(8);
  });

  it("Pot commun : chaque autre joueur verse 1 pièce (ou ce qu’il a)", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 8 }, j2: { pieces: 5 }, j3: { pieces: 0 } });
    chaos(banc, "pot_commun");
    expect(pieces(banc, "j1")).toBe(9);
    expect(pieces(banc, "j2")).toBe(4);
    expect(pieces(banc, "j3")).toBe(0);
  });

  it("Cadeau mystère : un objet, ou +3 pièces si l’inventaire est plein", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: [] }, j2: { inventaire: ["ancre", "ancre", "ancre"], pieces: 8 } });
    chaos(banc, "cadeau_mystere");
    chaos(banc, "cadeau_mystere", "j2");
    expect(banc.partie.joueur("j1").inventaire).toHaveLength(1);
    expect(pieces(banc, "j2")).toBe(11);
  });

  it("Taxe du premier : le premier paie 4 au joueur ; s’il est premier lui-même, +2", () => {
    const banc = banc3();
    installer(banc, { j1: { blinks: 2, pieces: 10 }, j2: { blinks: 0, pieces: 8 } });
    chaos(banc, "taxe_premier", "j2");
    expect(pieces(banc, "j1")).toBe(6);
    expect(pieces(banc, "j2")).toBe(12);
    chaos(banc, "taxe_premier", "j1");
    expect(pieces(banc, "j1")).toBe(8);
  });

  it("Aubaine du dernier : +8 au dernier, +2 sinon", () => {
    const banc = banc3();
    installer(banc, { j1: { blinks: 2, pieces: 10 }, j2: { blinks: 1, pieces: 8 }, j3: { blinks: 0, pieces: 8 } });
    chaos(banc, "aubaine_dernier", "j3");
    chaos(banc, "aubaine_dernier", "j1");
    expect(pieces(banc, "j3")).toBe(16);
    expect(pieces(banc, "j1")).toBe(12);
  });

  it("Blink qui s’envole : le Blink change de place à la fin du tour même sans achat", () => {
    const banc = banc3();
    chaos(banc, "blink_senvole");
    expect(banc.partie.s.blinkEnvole).toBe(true);
  });

  it("Danse des places : échange de positions avec un autre joueur (après les effets de case)", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A2" }, j2: { position: "A9" }, j3: { position: "A9" } });
    chaos(banc, "echange_places");
    expect(banc.partie.echangesDifferes).toHaveLength(1);
    expect(banc.partie.echangesDifferes[0]?.a).toBe("j1");
  });

  it("le tirage Chaos favorise les événements favorables en rattrapage (×1,4 contre ×0,6)", () => {
    const compter = (rattrapage: boolean): number => {
      let bons = 0;
      for (let g = 1; g <= 400; g++) {
        const banc = banc3({ graine: g });
        banc.partie.s.rattrapageActif = rattrapage;
        banc.partie.s.enRattrapage = rattrapage ? ["j1"] : [];
        const avant = banc.rec.evenements.length;
        resoudre(banc, "chaos", "j1");
        const ev = banc.rec.evenements.slice(avant).find((x) => x.type === "chaos");
        const id = ev && ev.type === "chaos" ? ev.evenementChaos : "";
        if (REGLAGES.chaos.find((c) => c.id === id)?.bon) bons++;
      }
      return bons;
    };
    expect(compter(true)).toBeGreaterThan(compter(false) + 40);
  });
});
