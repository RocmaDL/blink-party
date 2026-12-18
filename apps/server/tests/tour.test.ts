// Règles du tour : achat simultané du Blink, rattrapage, récompenses par rang, égalités, Blinks filants,
// déconnexion, Capitaine, arrivées en retard, absences.
import { describe, expect, it } from "vitest";
import { entrerRecompenses } from "../src/moteur/recompenses.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import type { EtatPrive } from "@blink/shared";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaPhase, avancerJusquaTour, banc3, creerBanc, evenementsDe, installer, jouerOrdrePassage, lancerDeImpose, type Banc } from "./aides.js";

function prive(banc: Banc, id: string): EtatPrive {
  return banc.partie.etatPrive(id) as EtatPrive;
}

describe("achat du Blink en passant (tour par tour)", () => {
  it("le joueur actif qui passe sur le Blink avec assez de pièces l’achète, et le Blink change de place tout de suite", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    p.s.prixBlink = 20;
    installer(banc, { j1: { position: "A2", pieces: 30 }, j2: { position: "A2", pieces: 25 }, j3: { position: "A2", pieces: 10 } });
    lancerDeImpose(banc, 4); // A3 (fourche), A4, A5 (Blink), A6
    avancerJusquaEtape(banc, "route", "j1");
    p.agir("j1", { type: "choisir_route", direction: "A4" });
    avancerJusquaEtape(banc, "blink", "j1");
    expect(p.joueur("j1").position).toBe("A5");
    expect(prive(banc, "j1").actionAttendue).toEqual({ type: "blink", prix: 20, peutPayer: true });
    expect(prive(banc, "j2").actionAttendue).toEqual({ type: "attente" });
    expect(() => p.agir("j2", { type: "acheter_blink", accepte: true })).toThrow(/pas ton tour|Blink/);
    p.agir("j1", { type: "acheter_blink", accepte: true });
    expect(p.joueur("j1").blinks).toBe(1);
    expect(p.joueur("j1").pieces).toBe(10);
    expect(p.s.caseBlink).not.toBe("A5");
    expect(evenementsDe(banc, "blink_achete")).toHaveLength(1);
    expect(evenementsDe(banc, "blink_deplace")).toHaveLength(1);
    // Le pion finit sa course (A6), sans nouvelle proposition.
    avancerJusquaTour(banc, "j2");
    expect(p.joueur("j1").position).toBe("A6");
    expect(evenementsDe(banc, "blink_achete")).toHaveLength(1);
  });

  it("refuser garde les pièces et le Blink ; sans réponse, il est refusé à 8 s (décision client)", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    p.s.prixBlink = 20;
    installer(banc, { j1: { position: "A4", pieces: 30 }, j2: { position: "A4", pieces: 30 } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "blink", "j1");
    p.agir("j1", { type: "acheter_blink", accepte: false });
    expect(p.joueur("j1").pieces).toBe(30);
    expect(p.s.caseBlink).toBe("A5");
    avancerJusquaTour(banc, "j2");
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "blink", "j2");
    banc.horloge.avancer(7900);
    expect(p.joueur("j2").blinks).toBe(0);
    banc.horloge.avancer(200);
    expect(p.joueur("j2").blinks).toBe(0);
    expect(p.joueur("j2").pieces).toBe(30);
  });

  it("un pion qui démarre son tour sur le Blink avec assez de pièces peut l’acheter avant de bouger", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    p.s.prixBlink = 20;
    installer(banc, { j1: { position: "A5", pieces: 25 } });
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "blink", "j1");
    expect(p.joueur("j1").position).toBe("A5");
    p.agir("j1", { type: "acheter_blink", accepte: true });
    expect(p.joueur("j1").blinks).toBe(1);
    avancerJusquaTour(banc, "j2");
    expect(p.joueur("j1").position).toBe("A7");
  });

  it("l’arrêt sur la case Blink ne rapporte pas l’effet bleu ; après achat non plus", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A5";
    p.s.prixBlink = 20;
    installer(banc, { j1: { position: "A4", pieces: 30 } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "blink", "j1");
    p.agir("j1", { type: "acheter_blink", accepte: true });
    avancerJusquaTour(banc, "j2");
    expect(p.joueur("j1").pieces).toBe(10); // 30 − 20, pas de +3 de la case bleue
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
  it("le rôle passe au joueur connecté depuis le plus longtemps et lui reste au retour de l’ancien", () => {
    const banc = creerBanc({ humains: 3 });
    banc.horloge.avancer(1000);
    banc.partie.deconnecter("j1");
    expect(banc.partie.s.capitaineId).toBe("j2");
    banc.partie.rejoindre("appareil-1");
    expect(banc.partie.s.capitaineId).toBe("j2");
  });

  it("un joueur déconnecté voit son dé lancé seul quand vient son tour", () => {
    const banc = banc3();
    banc.partie.deconnecter("j3");
    expect(banc.partie.joueur("j3").tour.de).toBeNull();
    avancerJusquaEtape(banc, "de", "j3");
    expect(banc.partie.joueur("j3").tour.deFinal).toBeGreaterThan(0);
  });

  it("4 tours d’absence : le joueur est retiré ; 2 tours : en veille", () => {
    const banc = banc3();
    banc.partie.deconnecter("j3");
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    expect(banc.partie.estVeille(banc.partie.joueur("j3"))).toBe(true);
    avancerJusqua(banc, () => banc.partie.s.tour === 5);
    expect(banc.partie.joueur("j3").retire).toBe(true);
    expect(banc.partie.joueur("j3").position).toBeNull();
  });
});

describe("arrivée en retard", () => {
  it("permise jusqu’au tour 3 (médiane des pièces, Blinks minimum), spectateur ensuite", () => {
    const banc = banc3({ humains: 3 });
    installer(banc, { j1: { pieces: 10, blinks: 2 }, j2: { pieces: 20, blinks: 1 }, j3: { pieces: 30, blinks: 3 } });
    const r = banc.partie.rejoindre("appareil-tardif");
    expect(r.joueurId).not.toBeNull();
    const j = banc.partie.joueur(r.joueurId as string);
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
