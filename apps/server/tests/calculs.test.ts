import { describe, expect, it } from "vitest";
import { PLATEAU_ANNEAU_NAVETTES, navetteOuverteAuTour } from "@blink/shared";
import { Alea } from "../src/moteur/alea.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { dureeTourSecondes, plafonnerTours, prixBlinkPour, toursPour } from "../src/moteur/reglages.js";

describe("nombre de tours et prix du Blink (tour par tour : 8 s + N × 25 s + mini-jeu de 200 s)", () => {
  // Spec de la refonte, section 7 : environ 8 tours en 60 minutes à 8 joueurs, 10 à 4. Le tableau de
  // 07-regles-generales.md (ancien rythme simultané) est remplacé ; reglages.json n’est pas touché ici.
  const attendu: Record<number, number[]> = {
    30: [5, 4, 4, 4, 4, 4],
    60: [11, 10, 10, 9, 8, 8],
    90: [18, 16, 15, 14, 13, 12],
  };
  for (const [duree, tours] of Object.entries(attendu)) {
    it(`${duree} minutes, de 3 à 8 joueurs`, () => {
      expect([3, 4, 5, 6, 7, 8].map((n) => toursPour(Number(duree), n))).toEqual(tours);
    });
  }

  it("durée d’une manche : 8 s + 25 s par joueur + 200 s de mini-jeu", () => {
    expect([3, 4, 5, 6, 7, 8].map((n) => dureeTourSecondes(n))).toEqual([283, 308, 333, 358, 383, 408]);
    expect(dureeTourSecondes(4)).toBe(5 * 60 + 8); // « ≈ 5 min 20 à 4 joueurs »
    expect(dureeTourSecondes(8)).toBe(6 * 60 + 48); // « 7 min à 8 joueurs »
  });

  it("le prix du Blink reste fixe à 20 pièces quel que soit le nombre de tours", () => {
    const prix = [4, 6, 7, 10, 11, 13, 14, 16, 17, 19].map((t) => prixBlinkPour(t));
    expect(prix).toEqual(Array(10).fill(20));
    expect(prixBlinkPour(toursPour(90, 8))).toBe(20);
  });

  it("applique uniquement un plafond entier positif valide", () => {
    expect(plafonnerTours(12, "5")).toBe(5);
    expect(plafonnerTours(4, "8")).toBe(4);
    for (const valeur of ["", " ", "5.5", "-1", "0", "abc", "1e2", "9007199254740992"]) {
      expect(plafonnerTours(12, valeur)).toBe(12);
    }
  });
});

describe("générateur à graine", () => {
  it("est reproductible et reprend après sauvegarde de l’état", () => {
    const a = new Alea(42);
    const b = new Alea(42);
    expect([a.suivant(), a.suivant(), a.entier(1, 6)]).toEqual([b.suivant(), b.suivant(), b.entier(1, 6)]);
    const etat = a.lireEtat();
    const reprise = new Alea(etat);
    expect(reprise.suivant()).toBe(a.suivant());
  });

  it("tire des entiers dans les bornes", () => {
    const a = new Alea(7);
    for (let i = 0; i < 500; i++) {
      const n = a.entier(1, 6);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(6);
    }
  });
});

describe("horloge simulée", () => {
  it("exécute les minuteurs dans l’ordre, y compris ceux créés en route, et gère l’annulation", () => {
    const h = new HorlogeSimulee(0);
    const ordre: string[] = [];
    h.apres(200, () => ordre.push("b"));
    h.apres(100, () => {
      ordre.push("a");
      h.apres(50, () => ordre.push("a2"));
    });
    const annule = h.apres(120, () => ordre.push("x"));
    annule.annuler();
    h.avancer(300);
    expect(ordre).toEqual(["a", "a2", "b"]);
    expect(h.maintenant()).toBe(300);
  });
});

describe("plateau Anneau et navettes", () => {
  const graphe = new GraphePlateau(PLATEAU_ANNEAU_NAVETTES);

  it("compte 30 cases et la navette ouverte tourne 1, 2, 3, 1…", () => {
    expect(graphe.ids).toHaveLength(30);
    expect([1, 2, 3, 4, 5, 6, 7].map(navetteOuverteAuTour)).toEqual([1, 2, 3, 1, 2, 3, 1]);
  });

  it("offre deux routes à la fourche seulement si la navette est ouverte", () => {
    const ouverte = graphe.routes("A2", 3, "avant", new Set([1]));
    expect(ouverte.map((r) => r.join(">")).sort()).toEqual(["A3>A4>A5", "A3>N1a>N1b"]);
    const fermee = graphe.routes("A2", 3, "avant", new Set([2]));
    expect(fermee.map((r) => r.join(">"))).toEqual(["A3>A4>A5"]);
  });

  it("à reculons, la navette ne s’emprunte qu’à la sortie et si elle est ouverte", () => {
    expect(graphe.routes("A14", 2, "arriere", new Set([1])).map((r) => r.join(">")).sort()).toEqual(["A13>A12", "N1b>N1a"]);
    expect(graphe.routes("A14", 2, "arriere", new Set([2])).map((r) => r.join(">"))).toEqual(["A13>A12"]);
  });

  it("la distance à travers les navettes est de 3 cases de A3 à A14", () => {
    expect(graphe.distance("A3", "A14")).toBe(3);
    expect(graphe.reculerSurAnneau("A5", 3)).toBe("A2");
    expect(graphe.reculerSurAnneau("A14", 1)).toBe("A13");
  });
});
