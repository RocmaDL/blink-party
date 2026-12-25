// Prix du Blink propre à chaque joueur : le prix de base (20, 30 ou 40 selon le nombre de tours), plus une fois ce
// prix par Blink déjà possédé.
import { describe, expect, it } from "vitest";
import { peutAcheterBlink, prixBlinkJoueur } from "../src/moteur/blink-moteur.js";
import { REGLAGES, prixBlinkPour, toursPour } from "../src/moteur/reglages.js";
import { avancerJusquaEtape, banc3, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

function joueurPublic(banc: Banc, id: string) {
  return banc.rec.etats.at(-1)?.joueurs.find((j) => j.id === id);
}

/** j1 part de A2 et traverse A5, où se trouve le Blink. */
function versBlink(pieces: number, blinks: number): Banc {
  const banc = banc3();
  banc.partie.s.caseBlink = "A5";
  banc.partie.s.prixBlink = 30;
  installer(banc, { j1: { position: "A2", pieces, blinks } });
  lancerDeImpose(banc, 3);
  avancerJusquaEtape(banc, "route", "j1");
  banc.partie.agir("j1", { type: "choisir_route", direction: "A4" });
  return banc;
}

describe("prix du Blink", () => {
  it("réglages : 30 au départ, une fois le prix de base en plus par Blink possédé", () => {
    expect(REGLAGES.prix_blink).toBe(30);
    expect(REGLAGES.prix_blink_hausse).toBe(1);
  });

  it("prix de base : 20, 30 et 40 pièces pour 60, 90 et 120 minutes ; à 8, moins de tours, donc un cran de moins : 20, 20 et 30", () => {
    for (const n of [3, 4, 5, 6, 7, 8]) {
      expect(prixBlinkPour(toursPour(60, n))).toBe(20);
      expect(prixBlinkPour(toursPour(90, n))).toBe(n === 8 ? 20 : 30);
      expect(prixBlinkPour(toursPour(120, n))).toBe(n === 8 ? 30 : 40);
    }
  });

  it("30, 60, 90, 120 : le prix suit les Blinks possédés, à la hausse comme à la baisse", () => {
    const { partie } = banc3();
    partie.s.prixBlink = 30;
    const j = partie.joueur("j1");
    expect([0, 1, 2, 3].map((b) => ((j.blinks = b), prixBlinkJoueur(partie, j)))).toEqual([30, 60, 90, 120]);
    // Un Blink volé : le suivant coûte moins cher à la victime, plus cher au voleur.
    const k = partie.joueur("j2");
    j.blinks = 2;
    k.blinks = 0;
    partie.api.transfererBlink("j1", "j2");
    expect([prixBlinkJoueur(partie, j), prixBlinkJoueur(partie, k)]).toEqual([60, 60]);
  });

  it("avec 1 Blink et 59 pièces, le deuxième lui échappe ; avec 60, il est pris d’office et coûte 60", () => {
    const pauvre = versBlink(59, 1);
    expect(peutAcheterBlink(pauvre.partie, pauvre.partie.joueur("j1"))).toBe(false);
    avancerJusquaEtape(pauvre, "choix", "j2");
    expect(pauvre.partie.joueur("j1").blinks).toBe(1);
    expect(evenementsDe(pauvre, "blink_achete")).toHaveLength(0);

    const riche = versBlink(60, 1);
    avancerJusquaEtape(riche, "blink", "j1");
    expect(riche.rec.prives.get("j1")?.at(-1)?.actionAttendue).toEqual({ type: "attente" });
    expect(riche.partie.joueur("j1")).toMatchObject({ blinks: 2, pieces: 0 });
    expect(evenementsDe(riche, "blink_achete").at(-1)).toMatchObject({ joueurId: "j1", prix: 60 });
  });

  it("état public : le prix de base sur le plateau, le prix de chacun sur son joueur", () => {
    const banc = versBlink(60, 1);
    expect(banc.rec.etats.at(-1)?.plateau.prixBlink).toBe(30);
    expect(joueurPublic(banc, "j1")?.prixBlink).toBe(60);
    expect(joueurPublic(banc, "j2")?.prixBlink).toBe(30);
    avancerJusquaEtape(banc, "blink", "j1");
    expect(joueurPublic(banc, "j1")?.prixBlink).toBe(90);
  });

  it("l’arrêt sur le Blink sans pouvoir payer dit le prix à la télé", () => {
    const banc = versBlink(45, 1);
    avancerJusquaEtape(banc, "choix", "j2");
    expect(evenementsDe(banc, "message").map((e) => e.texte)).toContain("Joueur1 n’a pas assez de pièces pour le Blink (60).");
  });

  it("l’arrêt sur le Blink avec 4 Blinks dit qu’il est au maximum, même s’il a de quoi payer", () => {
    const banc = versBlink(500, 4);
    avancerJusquaEtape(banc, "choix", "j2");
    expect(banc.partie.joueur("j1")).toMatchObject({ blinks: 4, pieces: 500 });
    const textes = evenementsDe(banc, "message").map((e) => e.texte);
    expect(textes).toContain("Joueur1 a déjà 4\u00a0Blinks, le maximum.");
    expect(textes.join(" ")).not.toContain("pas assez de pièces");
  });

  it("un bot qui a de quoi payer son Blink n’entame pas cette somme à la Station", () => {
    for (let graine = 1; graine <= 12; graine++) {
      const banc = banc3({ graine, partie: { botsActifs: true } });
      banc.partie.s.caseBlink = "A1";
      banc.partie.s.prixBlink = 30;
      installer(banc, { j1: { position: "A2", pieces: 65, blinks: 1 } });
      lancerDeImpose(banc, 6);
      avancerJusquaEtape(banc, "route", "j1");
      banc.partie.agir("j1", { type: "choisir_route", direction: "A4" });
      banc.partie.joueur("j1").estBot = true;
      avancerJusquaEtape(banc, "choix", "j2");
      expect(banc.partie.joueur("j1").pieces).toBeGreaterThanOrEqual(60);
    }
  });
});
