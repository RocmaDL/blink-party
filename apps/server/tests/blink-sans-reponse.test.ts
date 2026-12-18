// Réglage « Blink sans réponse » : une seule constante décide (BLINK_ACHAT_SANS_REPONSE), la décision finale revient au client.
import { describe, expect, it, vi } from "vitest";

const reglage = vi.hoisted(() => ({ valeur: "acheter" as "acheter" | "refuser" }));
vi.mock("../src/moteur/reglages.js", async (importOriginal) => {
  const orig = await importOriginal<Record<string, unknown>>();
  return Object.defineProperty({ ...orig }, "BLINK_ACHAT_SANS_REPONSE", { enumerable: true, get: () => reglage.valeur });
});

import { BLINK_ACHAT_SANS_REPONSE } from "../src/moteur/reglages.js";
import { avancerJusquaEtape, banc3, installer, lancerDeImpose } from "./aides.js";

function jusquauBlink(absent: boolean) {
  const banc = banc3();
  banc.partie.s.caseBlink = "A5";
  banc.partie.s.prixBlink = 10;
  installer(banc, { j1: { position: "A2", pieces: 50 } });
  lancerDeImpose(banc, 3);
  avancerJusquaEtape(banc, "route", "j1");
  banc.partie.agir("j1", { type: "choisir_route", direction: "A4" });
  avancerJusquaEtape(banc, "blink", "j1");
  if (absent) banc.partie.deconnecter("j1");
  return banc;
}

describe("BLINK_ACHAT_SANS_REPONSE", () => {
  it("valeur « acheter » : sans réponse (joueur lent), le Blink s’achète à 8 s", () => {
    reglage.valeur = "acheter";
    expect(BLINK_ACHAT_SANS_REPONSE).toBe("acheter");
    const banc = jusquauBlink(false);
    banc.horloge.avancer(8100);
    expect(banc.partie.joueur("j1").blinks).toBe(1);
  });

  it("valeur « refuser » : sans réponse, joueur lent ou absent, le Blink n’est pas acheté", () => {
    reglage.valeur = "refuser";
    for (const absent of [false, true]) {
      const banc = jusquauBlink(absent);
      banc.horloge.avancer(8100);
      expect(banc.partie.joueur("j1").blinks).toBe(0);
      expect(banc.partie.joueur("j1").pieces).toBe(50);
      expect(banc.partie.joueur("j1").tour.reponseBlink).toBe(false);
    }
  });
});
