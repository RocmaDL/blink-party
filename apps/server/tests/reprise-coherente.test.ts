// Points de reprise cohérents (revue indépendante, défaut 1) : une reprise rejoue le tour du joueur actif depuis son début.
import { describe, expect, it } from "vitest";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { PLATEAU_POTAGER_SATURNE } from "@blink/shared";
import type { Reglages } from "../src/moteur/reglages.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusquaEtape, avancerJusquaPhase, avancerJusquaTour, banc3, entrerALaHalte, fixerPrixBlink, installer, lancerDeImpose, type Banc } from "./aides.js";

function restaurer(etat: EtatMoteur, reglages?: Reglages): { p: Partie; h: HorlogeSimulee } {
  const h = new HorlogeSimulee();
  return { p: Partie.restaurer({ code: "ABCD", horloge: h, reglages }, JSON.parse(JSON.stringify(etat)) as EtatMoteur), h };
}

/** Prépare j1 et j2 (A2, 50 pièces, Blink en A5 à 10) ; j1 joue son tour (sans rien acheter), on arrive au choix de j2. */
function jusquaTourDeJ2(): Banc {
  const banc = banc3();
  banc.partie.s.caseBlink = "A5";
  fixerPrixBlink(banc, 10);
  installer(banc, { j1: { position: "A6", pieces: 50 }, j2: { position: "A2", pieces: 50 } });
  avancerJusquaTour(banc, "j2");
  return banc;
}

/** j2 joue : fourche (A4), Blink acheté en A5, jusqu’à la Station en A8. */
function jouerJusquaStation(banc: Banc): void {
  const p = banc.partie;
  lancerDeImpose(banc, 6);
  avancerJusquaEtape(banc, "route", "j2");
  p.agir("j2", { type: "choisir_route", direction: "A4" });
  avancerJusquaEtape(banc, "blink", "j2");
  p.agir("j2", { type: "repondre_blink", acheter: true });
  entrerALaHalte(banc, "j2");
}

describe("points de reprise cohérents", () => {
  it("conserve le plateau Anneau de l’instantané, même si les options demandent Potager", () => {
    const banc = banc3();
    const etat = banc.partie.instantaneArret();
    expect(etat.plateauId).toBe("anneau-navettes");
    const h = new HorlogeSimulee();
    const p = Partie.restaurer(
      { code: "ABCD", horloge: h, plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE) },
      JSON.parse(JSON.stringify(etat)) as EtatMoteur,
    );
    expect(p.graphe.plateau.id).toBe("anneau-navettes");
  });

  it("refuse un instantané historique sans identifiant de plateau", () => {
    const banc = banc3();
    const etat = banc.partie.instantaneArret();
    delete etat.plateauId;
    expect(() => restaurer(etat)).toThrow(/Plateau absent ou inconnu/);
  });

  it("reprise_pendant_station : le joueur reprend son tour depuis la case et les pièces d’avant, sans racheter le Blink", () => {
    const banc = jusquaTourDeJ2();
    jouerJusquaStation(banc);
    expect(banc.partie.joueur("j2").position).toBe("A8");
    expect(banc.partie.joueur("j2").blinks).toBe(1);
    const { p, h } = restaurer(banc.partie.instantaneArret(), banc.partie.reglages);
    const j2 = p.joueur("j2");
    expect(p.s.joueurActifId).toBe("j2");
    expect(p.s.etape).toBe("annonce");
    expect(j2.position).toBe("A2");
    expect(j2.pieces).toBe(50);
    expect(j2.blinks).toBe(0);
    expect(j2.tour.acheteurBlink).toBe(false);
    // Il rejoue : un seul achat du Blink, payé une seule fois.
    p.s.joueurs.forEach((j) => (j.connecte = true));
    for (let t = 0; t < 4000 && p.s.etape !== "choix"; t++) h.avancer(50);
    j2.tour.modif.deChoisi = 6;
    p.agir("j2", { type: "lancer_de" });
    for (let t = 0; t < 4000 && p.s.joueurActifId === "j2"; t++) {
      h.avancer(50);
      if (p.s.etape === "route" && j2.tour.routes.length > 0) p.agir("j2", { type: "choisir_route", direction: "A4" });
      if (p.s.blinkPropose) p.agir("j2", { type: "repondre_blink", acheter: true });
      if (p.s.halte) p.agir("j2", { type: "repondre_halte", entrer: false });
    }
    expect(j2.blinks).toBe(1);
    expect(j2.stats.piecesDepensees).toBe(10);
    expect(j2.pieces).toBe(40);
  });

  it("reprise_pendant_route : retour à la case d’avant le tour", () => {
    const banc = jusquaTourDeJ2();
    lancerDeImpose(banc, 6);
    avancerJusquaEtape(banc, "route", "j2");
    expect(banc.partie.joueur("j2").position).toBe("A3");
    const { p } = restaurer(banc.partie.instantaneArret());
    expect(p.joueur("j2").position).toBe("A2");
    expect(p.s.etape).toBe("annonce");
    expect(p.joueur("j2").tour.de).toBeNull();
    expect(p.s.pasRestants).toBeNull();
  });

  it("double_redemarrage_meme_manche : deux arrêts de suite pendant annonce_tour, la manche ne change pas", () => {
    const banc = banc3();
    avancerJusquaPhase(banc, "recompenses");
    avancerJusquaPhase(banc, "annonce_tour");
    const tour = banc.partie.s.tour;
    const a = restaurer(banc.partie.instantaneArret());
    expect(a.p.s.tour).toBe(tour);
    const b = restaurer(a.p.instantaneArret());
    expect(b.p.s.tour).toBe(tour);
    // Même un instantané brut pris en cours d’annonce (déjà incrémenté) ne saute pas de manche.
    const c = restaurer(JSON.parse(JSON.stringify(a.p.s)) as EtatMoteur);
    const d = restaurer(c.p.s);
    expect(d.p.s.tour).toBe(tour);
  });

  it("reprise_joueurs_deja_passes : seuls les joueurs restants jouent dans la manche", () => {
    const banc = jusquaTourDeJ2();
    avancerJusquaEtape(banc, "choix", "j2");
    const { p, h } = restaurer(banc.partie.instantaneArret());
    expect(p.s.indexJoueurActif).toBe(1);
    expect(p.s.joueurActifId).toBe("j2");
    const vus: string[] = [];
    for (let t = 0; t < 20000 && p.s.phase === "tour_joueur"; t++) {
      h.avancer(50);
      if (p.s.joueurActifId && vus.at(-1) !== p.s.joueurActifId) vus.push(p.s.joueurActifId);
    }
    expect(vus).toEqual(["j2", "j3"]);
  });
});
