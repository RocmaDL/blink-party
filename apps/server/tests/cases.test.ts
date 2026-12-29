// Une case = un test : bleue, rouge, Blink, Station, Chaos, Cadeau, Vol de Blink (attractions coupées).
// Citerne, Serre, Lunette, Pie et Cueillette : attractions.test.ts. Les 18 événements Chaos, un par un : chaos.test.ts.
import { describe, expect, it } from "vitest";
import { REGISTRE_CASES } from "../src/cases/index.js";
import { REGISTRE_CHAOS, declencherChaos } from "../src/cases/chaos/index.js";
import type { ReglagesChaos } from "../src/moteur/reglages.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { banc3, evenementsDe, installer, sansAttractions, type Banc } from "./aides.js";

function resoudre(banc: Banc, type: Parameters<typeof REGISTRE_CASES.get>[0], joueurId: string): void {
  const j = banc.partie.joueur(joueurId);
  banc.partie.transaction(() => REGISTRE_CASES.get(type)?.resoudre({ api: banc.partie.api, joueur: j, caseId: j.position ?? "A0" }));
}

describe("cases du plateau", () => {
  it("le registre contient les 9 types de case qui ont un effet à l’arrivée", () => {
    expect([...REGISTRE_CASES.keys()].sort()).toEqual(["bleue", "blink", "boutique", "cadeau", "chaos", "citerne", "petite", "rouge", "vol_blink"]);
  });

  it("petite (nouveauté pas encore ouverte) : +2 pièces, rien d’autre", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 8 } });
    const avant = banc.rec.evenements.length;
    resoudre(banc, "petite", "j1");
    expect(banc.partie.joueur("j1").pieces).toBe(10);
    expect(banc.rec.evenements.slice(avant).map((e) => e.type)).toEqual(["pieces"]);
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
  it("les 18 événements sont enregistrés et correspondent à reglages.json", () => {
    expect(REGISTRE_CHAOS.size).toBe(18);
    expect(REGLAGES.chaos.map((c) => c.id).sort()).toEqual([...REGISTRE_CHAOS.keys()].sort());
  });

  /** Déclenche cet événement, sans passer par le tirage. */
  function chaos(banc: Banc, id: string, joueurId = "j1"): void {
    const params = REGLAGES.chaos.find((c) => c.id === id) as ReglagesChaos;
    banc.partie.transaction(() => declencherChaos(REGISTRE_CHAOS.get(id)!, { api: banc.partie.api, joueur: banc.partie.joueur(joueurId), params }));
  }

  it("Retour au départ, Marche arrière et Droit au Blink sont différés et n’activent pas la case d’arrivée", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A5", pieces: 8 } });
    chaos(banc, "retour_depart");
    chaos(banc, "recul");
    chaos(banc, "teleport_blink");
    const { plateau } = banc.partie.api;
    expect(banc.partie.deplacementsForces).toEqual([
      { id: "j1", vers: "A0" },
      { id: "j1", vers: plateau.reculerSurAnneau("A5", 10) },
      { id: "j1", vers: plateau.reculerSurAnneau(banc.partie.s.caseBlink, 3) },
    ]);
    expect(banc.partie.joueur("j1")).toMatchObject({ position: "A5", pieces: 8 });
  });

  it("Blink qui s’envole : le Blink change de place à la fin du tour même sans achat", () => {
    const banc = banc3();
    chaos(banc, "blink_senvole");
    expect(banc.partie.s.blinkEnvole).toBe(true);
  });

  it("la case tire un événement, compte la visite et l’annonce une seule fois", () => {
    const banc = banc3();
    const avant = banc.rec.evenements.length;
    resoudre(banc, "chaos", "j1");
    expect(banc.rec.evenements.slice(avant).filter((e) => e.type === "chaos")).toHaveLength(1);
    expect(banc.partie.joueur("j1").stats.chaosVisites).toBe(1);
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
        if (banc.rec.evenements.slice(avant).some((e) => e.type === "chaos" && e.bon)) bons++;
      }
      return bons;
    };
    expect(compter(true)).toBeGreaterThan(compter(false) + 40);
  });
});
