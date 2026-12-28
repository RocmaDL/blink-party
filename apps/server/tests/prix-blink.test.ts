// Prix du Blink : il monte par paliers (20, 30 puis 40) avec les Blinks achetés dans la partie, et il se paie si on le veut.
import { describe, expect, it } from "vitest";
import { peutAcheterBlink, prixBlinkJoueur, prixPleinBlink } from "../src/moteur/blink-moteur.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { avancerJusquaEtape, banc3, evenementsDe, fixerPrixBlink, installer, lancerDeImpose, type Banc } from "./aides.js";

function joueurPublic(banc: Banc, id: string) {
  return banc.rec.etats.at(-1)?.joueurs.find((j) => j.id === id);
}

/** j1 part de A2 et traverse A5, où se trouve le Blink. `achats` : Blinks déjà achetés par j2. */
function versBlink(pieces: number, options: { blinks?: number; achats?: number } = {}): Banc {
  const banc = banc3();
  banc.partie.s.caseBlink = "A5";
  banc.partie.joueur("j2").stats.blinksAchetes = options.achats ?? 0;
  installer(banc, { j1: { position: "A2", pieces, blinks: options.blinks ?? 0 } });
  lancerDeImpose(banc, 3);
  avancerJusquaEtape(banc, "route", "j1");
  banc.partie.agir("j1", { type: "choisir_route", direction: "A4" });
  return banc;
}

describe("prix du Blink", () => {
  it("réglages : 20, 30 puis 40 pièces, pour toute la table", () => {
    expect(REGLAGES.prix_blink_paliers).toEqual([20, 30, 40]);
    expect(REGLAGES.prix_blink_portee).toBe("table");
  });

  it("le prix suit les Blinks achetés par la table, puis reste au dernier palier", () => {
    const { partie } = banc3();
    const [j, k] = [partie.joueur("j1"), partie.joueur("j2")];
    const prix = [0, 1, 2, 3, 9].map((n) => ((k.stats.blinksAchetes = n), prixBlinkJoueur(partie, j)));
    expect(prix).toEqual([20, 30, 40, 40, 40]);
    k.stats.blinksAchetes = 1;
    j.stats.blinksAchetes = 1;
    expect(prixBlinkJoueur(partie, partie.joueur("j3"))).toBe(40); // un achat chacun : troisième palier pour tous
  });

  it("un Blink volé ne change aucun prix ; un acheteur parti compte toujours", () => {
    const { partie } = banc3();
    partie.joueur("j1").blinks = 2;
    partie.api.transfererBlink("j1", "j2");
    expect(prixPleinBlink(partie)).toBe(20);
    partie.joueur("j1").stats.blinksAchetes = 1;
    partie.joueur("j1").retire = true;
    expect(prixPleinBlink(partie)).toBe(30);
  });

  it("portée « joueur » : chacun paie selon ses propres achats", () => {
    const banc = banc3();
    Object.assign(banc.partie, { reglages: { ...banc.partie.reglages, prix_blink_portee: "joueur" } });
    banc.partie.joueur("j1").stats.blinksAchetes = 1;
    expect(prixBlinkJoueur(banc.partie, banc.partie.joueur("j1"))).toBe(30);
    expect(prixBlinkJoueur(banc.partie, banc.partie.joueur("j2"))).toBe(20);
  });

  it("deuxième Blink de la table : 29 pièces ne suffisent pas, avec 30 la question se pose et il coûte 30", () => {
    const pauvre = versBlink(29, { achats: 1 });
    expect(peutAcheterBlink(pauvre.partie, pauvre.partie.joueur("j1"))).toBe(false);
    avancerJusquaEtape(pauvre, "choix", "j2");
    expect(pauvre.partie.joueur("j1").blinks).toBe(0);
    expect(evenementsDe(pauvre, "blink_achete")).toHaveLength(0);

    const riche = versBlink(30, { achats: 1 });
    avancerJusquaEtape(riche, "blink", "j1");
    expect(riche.rec.prives.get("j1")?.at(-1)?.actionAttendue).toEqual({ type: "blink", prix: 30, pieces: 30, reste: 0 });
    riche.partie.agir("j1", { type: "repondre_blink", acheter: true });
    expect(riche.partie.joueur("j1")).toMatchObject({ blinks: 1, pieces: 0 });
    expect(evenementsDe(riche, "blink_achete").at(-1)).toMatchObject({ joueurId: "j1", prix: 30 });
  });

  it("état public : le prix de la table sur le plateau, celui de chacun sur son joueur, à jour dès l’achat", () => {
    const banc = versBlink(60);
    avancerJusquaEtape(banc, "blink", "j1");
    expect(banc.rec.etats.at(-1)?.plateau.prixBlink).toBe(20);
    expect(joueurPublic(banc, "j1")?.prixBlink).toBe(20);
    banc.partie.agir("j1", { type: "repondre_blink", acheter: true });
    expect(banc.rec.etats.at(-1)?.plateau.prixBlink).toBe(30);
    expect(joueurPublic(banc, "j2")?.prixBlink).toBe(30);
  });

  it("l’arrêt sur le Blink sans pouvoir payer dit le prix à la télé", () => {
    const banc = versBlink(25, { achats: 1 });
    avancerJusquaEtape(banc, "choix", "j2");
    expect(evenementsDe(banc, "message").map((e) => e.texte)).toContain("Joueur1 n’a pas assez de pièces pour le Blink (30).");
  });

  it("l’arrêt sur le Blink avec 4 Blinks dit qu’il est au maximum, même s’il a de quoi payer", () => {
    const banc = versBlink(500, { blinks: 4 });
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
      fixerPrixBlink(banc, 60);
      installer(banc, { j1: { position: "A2", pieces: 65 } });
      lancerDeImpose(banc, 6);
      avancerJusquaEtape(banc, "route", "j1");
      banc.partie.agir("j1", { type: "choisir_route", direction: "A4" });
      banc.partie.joueur("j1").estBot = true;
      avancerJusquaEtape(banc, "choix", "j2");
      expect(banc.partie.joueur("j1").pieces).toBeGreaterThanOrEqual(60);
    }
  });
});
