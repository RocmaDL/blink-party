// Règles du tour : achat simultané du Blink, rattrapage, récompenses par rang, égalités, Blinks filants,
// déconnexion, Capitaine, arrivées en retard, absences.
import { describe, expect, it } from "vitest";
import { entrerRecompenses } from "../src/moteur/recompenses.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import type { EtatPrive } from "@blink/shared";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaPhase, avancerJusquaTour, banc3, creerBanc, evenementsDe, fixerPrixBlink, installer, jouerOrdrePassage, lancerDeImpose, type Banc } from "./aides.js";

function prive(banc: Banc, id: string): EtatPrive {
  return banc.partie.etatPrive(id) as EtatPrive;
}

describe("achat du Blink en passant (tour par tour)", () => {
  it("le joueur actif qui passe sur le Blink avec assez de pièces peut l’acheter, et le Blink change de place tout de suite", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    fixerPrixBlink(banc, 20);
    installer(banc, { j1: { position: "A2", pieces: 30 }, j2: { position: "A2", pieces: 25 }, j3: { position: "A2", pieces: 10 } });
    lancerDeImpose(banc, 4); // A3 (fourche), A4, A5 (Blink), A6
    avancerJusquaEtape(banc, "route", "j1");
    p.agir("j1", { type: "choisir_route", direction: "A4" });
    avancerJusquaEtape(banc, "blink", "j1");
    expect(p.joueur("j1").position).toBe("A5");
    expect(prive(banc, "j1").actionAttendue).toEqual({ type: "blink", prix: 20, pieces: 30, reste: 10 });
    expect(p.joueur("j1").blinks).toBe(0);
    p.agir("j1", { type: "repondre_blink", acheter: true });
    expect(p.joueur("j1").blinks).toBe(1);
    expect(p.joueur("j1").pieces).toBe(10);
    expect(p.s.caseBlink).not.toBe("A5");
    expect(evenementsDe(banc, "blink_achete")).toHaveLength(1);
    expect(evenementsDe(banc, "blink_deplace")).toHaveLength(1);
    // Le pion finit sa course (A6), sans nouvel achat.
    avancerJusquaTour(banc, "j2");
    expect(p.joueur("j1").position).toBe("A6");
    expect(evenementsDe(banc, "blink_achete")).toHaveLength(1);
  });

  it("un joueur absent ne l’achète pas : le pion passe sans que la table attende", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    fixerPrixBlink(banc, 20);
    installer(banc, { j1: { position: "A4", pieces: 30 } });
    lancerDeImpose(banc, 1);
    p.deconnecter("j1");
    const etapes = new Set<string>();
    avancerJusqua(banc, () => {
      etapes.add(p.s.etape ?? "");
      return p.s.joueurActifId === "j2" && p.s.etape === "choix";
    }, undefined, 50);
    expect(p.joueur("j1")).toMatchObject({ blinks: 0, pieces: 30 });
    expect(etapes.has("blink")).toBe(false);
  });

  it("un seul Blink par tour, même si le suivant se trouve sur le reste du chemin", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    fixerPrixBlink(banc, 10);
    installer(banc, { j1: { position: "A4", pieces: 90 } });
    lancerDeImpose(banc, 6);
    avancerJusquaEtape(banc, "blink", "j1");
    p.agir("j1", { type: "repondre_blink", acheter: true });
    p.s.caseBlink = "A7";
    avancerJusquaTour(banc, "j2");
    expect(p.joueur("j1").blinks).toBe(1);
  });

  it("un pion qui démarre son tour sur le Blink avec assez de pièces peut l’acheter avant de bouger", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    fixerPrixBlink(banc, 20);
    installer(banc, { j1: { position: "A5", pieces: 25 } });
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "blink", "j1");
    expect(p.joueur("j1").position).toBe("A5");
    p.agir("j1", { type: "repondre_blink", acheter: true });
    expect(p.joueur("j1").blinks).toBe(1);
    avancerJusquaTour(banc, "j2");
    expect(p.joueur("j1").position).toBe("A7");
  });

  it("l’arrêt sur la case Blink ne rapporte pas l’effet bleu ; après achat non plus", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    fixerPrixBlink(banc, 20);
    installer(banc, { j1: { position: "A4", pieces: 30 } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "blink", "j1");
    p.agir("j1", { type: "repondre_blink", acheter: true });
    avancerJusquaTour(banc, "j2");
    expect(p.joueur("j1").pieces).toBe(10); // 30 − 20, sans l’effet de la case bleue
  });
});

describe("récompenses de mini-jeu par rang", () => {
  for (const n of [3, 4, 5, 6, 7, 8]) {
    it(`${n} joueurs : gains du tableau`, () => {
      const banc = creerBanc({ humains: 1, bots: n - 1, partie: { botsActifs: false } });
      banc.partie.lancer(banc.capitaine);
      jouerOrdrePassage(banc);
      avancerJusquaPhase(banc, "tour_joueur");
      const ids = banc.partie.s.joueurs.map((j) => j.id);
      for (const j of banc.partie.s.joueurs) j.pieces = 0;
      banc.partie.s.rattrapageActif = false;
      banc.partie.s.miniJeu = { id: "compte-juste", numero: 1, graine: 1, sousPhase: "resultats", participants: ids, departs: [], classement: ids, annule: false, faitsMarquants: [] };
      banc.partie.transaction(() => entrerRecompenses(banc.partie));
      const attendu = REGLAGES.gains_mini_jeu_par_rang[String(n)] as number[];
      expect(ids.map((id) => banc.partie.joueur(id).pieces)).toEqual(attendu);
      expect(banc.partie.s.recompenses?.gagnant).toBe(ids[0]);
    });
  }

  it("mini-jeu annulé : tous reçoivent le gain du rang ⌈N/2⌉, aucun objet", () => {
    const banc = banc3();
    const ids = banc.partie.s.joueurs.map((j) => j.id);
    for (const j of banc.partie.s.joueurs) j.pieces = 0;
    banc.partie.s.rattrapageActif = false;
    banc.partie.s.miniJeu = { id: "x", numero: 1, graine: 1, sousPhase: "resultats", participants: ids, departs: [], classement: null, annule: true, faitsMarquants: [] };
    banc.partie.transaction(() => entrerRecompenses(banc.partie));
    expect(ids.map((id) => banc.partie.joueur(id).pieces)).toEqual([9, 9, 9]);
    expect(banc.partie.s.recompenses?.propositions).toEqual([]);
  });
});

describe("rattrapage", () => {
  it("actif seulement avec 1 Blink d’écart ; les ⌈N/4⌉ derniers ; prime de +2 au mini-jeu", () => {
    const banc = banc3();
    installer(banc, { j1: { blinks: 2 }, j2: { blinks: 1 }, j3: { blinks: 0 } });
    // On rejoue le calcul du tour suivant en passant par la fin du tour.
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce_tour");
    expect(banc.partie.s.rattrapageActif).toBe(true);
    expect(banc.partie.s.enRattrapage).toHaveLength(1);
  });

  it("inactif sans écart d’un Blink", () => {
    const banc = banc3();
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce_tour");
    expect(banc.partie.s.rattrapageActif).toBe(false);
  });
});

describe("Capitaine et déconnexion", () => {
  it("un joueur déconnecté voit son dé lancé seul quand vient son tour", () => {
    const banc = banc3();
    banc.partie.deconnecter("j3");
    expect(banc.partie.joueur("j3").tour.de).toBeNull();
    avancerJusquaEtape(banc, "de", "j3");
    expect(banc.partie.joueur("j3").tour.deFinal).toBeGreaterThan(0);
  });

  it("4 tours d’absence : le joueur est retiré ; 2 tours : en veille", () => {
    const banc = banc3({ humains: 4 });
    banc.partie.deconnecter("j4");
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    expect(banc.partie.estVeille(banc.partie.joueur("j4"))).toBe(true);
    avancerJusqua(banc, () => banc.partie.s.tour === 5);
    expect(banc.partie.joueur("j4").retire).toBe(true);
    expect(banc.partie.joueur("j4").position).toBeNull();
  });

  it("à trois, un joueur parti ne prive pas les autres de mini-jeux : au bout de 4 tours, un bot prend sa place", () => {
    const banc = banc3({ humains: 3 });
    banc.partie.deconnecter("j3");
    avancerJusqua(banc, () => banc.partie.s.tour === 2);
    const joues = banc.partie.s.historiqueMiniJeux.length;
    // Au tour 2, on sait qu’il n’est plus là : aucun mini-jeu joué pour être annulé à la fin.
    avancerJusqua(banc, () => banc.partie.s.phase === "recompenses");
    expect(banc.partie.s.miniJeu).toMatchObject({ annule: true, id: "aucun" });
    expect(evenementsDe(banc, "message").some((e) => e.texte.includes("Il manque un joueur"))).toBe(true);
    expect(banc.partie.s.historiqueMiniJeux).toHaveLength(joues);
    avancerJusqua(banc, () => banc.partie.s.tour === 5);
    expect(banc.partie.joueur("j3")).toMatchObject({ retire: false, estBot: true });
    expect(banc.partie.joueur("j3").position).not.toBeNull();
    expect(evenementsDe(banc, "message").some((e) => e.texte.startsWith("Un bot prend la place de"))).toBe(true);
    avancerJusqua(banc, () => banc.partie.s.phase === "mini_jeu" && banc.partie.s.sousPhase === "resultats");
    expect(banc.partie.s.miniJeu?.annule).toBe(false);
  });
});

describe("arrivée en retard", () => {
  it("permise jusqu’au tour 3 (médiane des pièces, Blinks minimum), spectateur ensuite", () => {
    const banc = banc3({ humains: 3 });
    installer(banc, { j1: { pieces: 10, blinks: 2 }, j2: { pieces: 20, blinks: 1 }, j3: { pieces: 30, blinks: 3 } });
    const r = banc.partie.rejoindre("appareil-tardif");
    expect(r.joueurId).not.toBeNull();
    const j = banc.partie.joueur(r.joueurId as string);
    banc.partie.definirProfil(j.id, { pseudo: "Tardif", astre: j.astre, couleur: j.couleur });
    expect(j.pieces).toBe(20);
    expect(j.blinks).toBe(1);
    expect(j.inventaire).toEqual([]);
    expect(banc.partie.estActif(j)).toBe(false);
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce_tour");
    expect(banc.partie.estActif(j)).toBe(true);
    expect(banc.partie.s.ordre).toEqual(["j1", "j2", "j3", j.id]); // l’ordre ne change pas : l’arrivant passe en dernier
    avancerJusqua(banc, () => banc.partie.s.tour === 4);
    expect(banc.partie.rejoindre("appareil-trop-tard").spectateur).toBe(true);
  });
});
