// Règles du tour : achat simultané du Blink, rattrapage, récompenses par rang, égalités, Blinks filants,
// déconnexion, Capitaine, arrivées en retard, absences.
import { describe, expect, it } from "vitest";
import { entrerRecompenses } from "../src/moteur/recompenses.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { avancerJusquaPhase, banc3, creerBanc, evenementsDe, imposerDes, installer, avancerJusqua } from "./aides.js";

describe("achat simultané du Blink", () => {
  it("tous les joueurs qui passent dessus avec assez de pièces l’achètent, puis il change de place", () => {
    const banc = banc3();
    banc.partie.s.caseBlink = "A5";
    banc.partie.s.prixBlink = 20;
    installer(banc, { j1: { position: "A2", pieces: 30 }, j2: { position: "A2", pieces: 25 }, j3: { position: "A2", pieces: 10 } });
    imposerDes(banc, 3);
    avancerJusquaPhase(banc, "blink");
    expect(banc.partie.joueur("j1").tour.acheteurBlink).toBe(true);
    expect(banc.partie.joueur("j2").tour.acheteurBlink).toBe(true);
    expect(banc.partie.joueur("j3").tour.acheteurBlink).toBe(false);
    banc.partie.agir("j1", { type: "acheter_blink", accepte: true });
    banc.partie.agir("j2", { type: "acheter_blink", accepte: false });
    avancerJusquaPhase(banc, "resolution");
    expect(banc.partie.joueur("j1").blinks).toBe(1);
    expect(banc.partie.joueur("j2").blinks).toBe(0);
    expect(evenementsDe(banc, "blink_achete")).toHaveLength(1);
    expect(banc.partie.s.caseBlink).not.toBe("A5");
  });

  it("sans réponse, l’achat se fait ; seules les pièces du début du déplacement comptent", () => {
    const banc = banc3();
    banc.partie.s.caseBlink = "A5";
    banc.partie.s.prixBlink = 20;
    installer(banc, { j1: { position: "A2", pieces: 20 }, j2: { position: "A2", pieces: 19 }, j3: { position: "A2", pieces: 40 } });
    imposerDes(banc, 3);
    avancerJusquaPhase(banc, "resolution");
    expect(banc.partie.joueur("j1").blinks).toBe(1);
    expect(banc.partie.joueur("j2").blinks).toBe(0);
    expect(banc.partie.joueur("j3").blinks).toBe(1);
  });
});

describe("récompenses de mini-jeu par rang", () => {
  for (const n of [3, 4, 5, 6, 7, 8]) {
    it(`${n} joueurs : gains du tableau`, () => {
      const banc = creerBanc({ humains: 1, bots: n - 1, partie: { botsActifs: false } });
      banc.partie.lancer(banc.capitaine);
      avancerJusquaPhase(banc, "objets_de");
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
    expect(ids.map((id) => banc.partie.joueur(id).pieces)).toEqual([5, 5, 5]);
    expect(banc.partie.s.recompenses?.propositions).toEqual([]);
  });
});

describe("rattrapage", () => {
  it("actif seulement avec 1 Blink d’écart ; les ⌈N/4⌉ derniers ; prime de +2 au mini-jeu", () => {
    const banc = banc3();
    installer(banc, { j1: { blinks: 2 }, j2: { blinks: 1 }, j3: { blinks: 0 } });
    // On rejoue le calcul du tour suivant en passant par la fin du tour.
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce");
    expect(banc.partie.s.rattrapageActif).toBe(true);
    expect(banc.partie.s.enRattrapage).toHaveLength(1);
  });

  it("inactif sans écart d’un Blink", () => {
    const banc = banc3();
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce");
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

  it("un joueur déconnecté voit son dé lancé seul à la fin de la phase", () => {
    const banc = banc3();
    banc.partie.deconnecter("j3");
    expect(banc.partie.joueur("j3").tour.de).toBeNull();
    avancerJusquaPhase(banc, "revelation");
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
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce");
    expect(banc.partie.estActif(j)).toBe(true);
    avancerJusqua(banc, () => banc.partie.s.tour === 4);
    expect(banc.partie.rejoindre("appareil-trop-tard").spectateur).toBe(true);
  });
});
