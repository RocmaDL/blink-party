// La Pousse qui grandit (docs/superpowers/plans/2026-12-29-deux-plateaux.md, tâche 6) : semis, pousse, citrouille, et un péage qui
// monte de 3 à 5 puis 8 pièces à chaque tour de table. L’ancien plateau, lui, garde son péage fixe de 5.
import type { IdCase, IdJoueur } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { vautLaPeineDePlanter } from "../src/bots/graine-bot.js";
import { routeBot } from "../src/bots/route-bot.js";
import { premierTourDuSoir } from "../src/moteur/crepuscule-moteur.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { graphePourPlateauId } from "../src/moteur/plateau.js";
import { empechementPousse, fanerPousse, montantPeage, payerPeage, planterPousse, poussesParJoueur } from "../src/moteur/pousses-moteur.js";
import { retirerJoueur } from "../src/moteur/recompenses.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { preparerAnnulation, preparerPlateau } from "../src/moteur/secours.js";
import type { EtatMoteur, PousseEtat } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaTour, bancPotager, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

const P = REGLAGES.attractions.pousses;
const PLANTABLES = 17;

const graphe = (id: string) => {
  const g = graphePourPlateauId(id);
  if (!g) throw new Error(`plateau inconnu : ${id}`);
  return g;
};
/** Une partie sur ce plateau, tout ouvert, douze tours : le soir tombe au onzième. */
function banc(plateau = "potager", humains = 3): Banc {
  const b = bancPotager({ humains, partie: { plateau: graphe(plateau) } });
  b.partie.s.toursTotal = 12;
  return b;
}
const planter = (b: Banc, id: IdJoueur, caseId: IdCase): void => b.partie.transaction(() => planterPousse(b.partie, id, caseId));
const enCase = (b: Banc, caseId: IdCase): PousseEtat => b.partie.s.pousses.find((x) => x.caseId === caseId)!;
const publique = (b: Banc, caseId: IdCase) => b.partie.etatPublic().plateau.pousses?.find((x) => x.caseId === caseId);

/** Ce que coûte la Pousse de cette case, et son stade publié, à chacun de ces tours. */
function auFil(b: Banc, caseId: IdCase, tours: readonly number[]): { stade: number | undefined; peage: number }[] {
  return tours.map((tour) => {
    b.partie.s.tour = tour;
    const vue = publique(b, caseId);
    expect(vue?.peage, `tour ${tour}`).toBe(montantPeage(b.partie, enCase(b, caseId)));
    return { stade: vue?.stade, peage: vue!.peage };
  });
}

describe("la Pousse qui grandit", () => {
  it("les réglages : trois stades, deux Pousses par joueur, une seule dès cinq joueurs", () => {
    expect(P).toMatchObject({ peage: 5, stades: [3, 5, 8], par_joueur: 2, par_joueur_des_5: 1 });
  });

  it("3 pièces le tour où on la plante, 5 au suivant, 8 ensuite, puis toujours 8", () => {
    const b = banc();
    b.partie.s.tour = 2;
    planter(b, "j1", "P01");
    expect(enCase(b, "P01")).toEqual({ caseId: "P01", joueurId: "j1", tour: 2 });
    expect(auFil(b, "P01", [2, 3, 4, 5, 9])).toEqual([
      { stade: 1, peage: 3 },
      { stade: 2, peage: 5 },
      { stade: 3, peage: 8 },
      { stade: 3, peage: 8 },
      { stade: 3, peage: 8 },
    ]);
  });

  it("le Crépuscule double chaque stade : 6, 10, 16", () => {
    const b = banc();
    const soir = premierTourDuSoir(b.partie);
    expect(soir).toBe(11);
    b.partie.s.tour = soir;
    planter(b, "j1", "P01");
    expect(auFil(b, "P01", [soir, soir + 1])).toEqual([{ stade: 1, peage: 6 }, { stade: 2, peage: 10 }]);
    b.partie.s.pousses = [{ caseId: "P03", joueurId: "j1", tour: 4 }];
    expect(auFil(b, "P03", [soir - 1, soir])).toEqual([{ stade: 3, peage: 8 }, { stade: 3, peage: 16 }]);
  });

  it("le passant verse le montant du stade, dans une vraie partie, tour après tour", () => {
    const b = banc();
    installer(b, { j1: { position: "P01", pieces: 0, blinks: 4, inventaire: ["graine"] }, j2: { position: "D0", pieces: 90, blinks: 4 }, j3: { position: "P16", pieces: 0, blinks: 4 } });
    b.partie.agir("j1", { type: "utiliser_objet", objet: "graine" });
    expect(evenementsDe(b, "pousse")).toEqual([expect.objectContaining({ joueurId: "j1", caseId: "P01", temps: "plantee" })]);
    const debut = b.partie.s.tour;
    for (const [i, attendu] of [3, 5, 8, 8].entries()) {
      avancerJusqua(b, () => b.partie.s.tour === debut + i && b.partie.s.joueurActifId === "j2" && b.partie.s.etape === "choix", 3_600_000, 50);
      installer(b, { j2: { position: "P00" } });
      b.rec.evenements.length = 0;
      lancerDeImpose(b, 1);
      avancerJusquaTour(b, "j3");
      expect(evenementsDe(b, "peage"), `tour ${debut + i}`).toEqual([expect.objectContaining({ joueurId: "j2", proprietaireId: "j1", caseId: "P01", montant: attendu })]);
      expect(evenementsDe(b, "pieces").filter((e) => e.raison === "Pousse").map((e) => [e.joueurId, e.delta])).toEqual([["j2", -attendu], ["j1", attendu]]);
    }
  });

  it("le propriétaire ne paie jamais, à aucun stade ; qui a moins paie ce qu’il a", () => {
    const b = banc();
    planter(b, "j1", "P01");
    const { tour } = b.partie.s;
    for (let i = 0; i < 4; i++) {
      b.partie.s.tour = tour + i;
      installer(b, { j1: { pieces: 50 }, j2: { pieces: 2 } });
      b.partie.transaction(() => {
        expect(payerPeage(b.partie, b.partie.joueur("j1"), "P01")).toBe(0);
        expect(payerPeage(b.partie, b.partie.joueur("j2"), "P01")).toBeGreaterThan(0);
      });
      expect([b.partie.joueur("j1").pieces, b.partie.joueur("j2").pieces]).toEqual([52, 0]);
    }
  });

  it("sauvegardée puis reprise, elle garde son âge", () => {
    const b = banc();
    b.partie.s.tour = 3;
    planter(b, "j1", "P01");
    b.partie.s.tour = 4;
    const reprise = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee() }, JSON.parse(JSON.stringify(b.partie.s)) as EtatMoteur);
    expect(reprise.s.pousses).toEqual([{ caseId: "P01", joueurId: "j1", tour: 3 }]);
    expect(reprise.etatPublic().plateau.pousses).toEqual([{ caseId: "P01", joueurId: "j1", stade: 2, peage: 5 }]);
    reprise.arreter();
  });
});

describe("sans croissance", () => {
  it("sur l’ancien plateau : 5 pièces, toujours, et deux Pousses par joueur à toutes les tables", () => {
    for (const humains of [3, 8]) {
      const b = banc("potager-saturne", humains);
      b.partie.s.tour = 2;
      planter(b, "j1", "P05");
      expect(enCase(b, "P05")).toEqual({ caseId: "P05", joueurId: "j1" });
      expect(auFil(b, "P05", [2, 3, 4, 9])).toEqual(Array(4).fill({ stade: 2, peage: 5 }));
      // Même si un âge s’y trouvait.
      b.partie.s.pousses = [{ caseId: "P05", joueurId: "j1", tour: 2 }];
      expect(auFil(b, "P05", [2, 9])).toEqual(Array(2).fill({ stade: 2, peage: 5 }));
      expect(auFil(b, "P05", [premierTourDuSoir(b.partie)])).toEqual([{ stade: 2, peage: 10 }]);
      expect(b.partie.etatPublic().plateau.peage).toBe(10);
      expect(poussesParJoueur(b.partie)).toBe(2);
    }
  });

  it("une vieille sauvegarde, sans le tour où l’on a planté : 5 pièces, sans grandir", () => {
    const b = banc();
    b.partie.s.pousses = [{ caseId: "P01", joueurId: "j1" }];
    expect(auFil(b, "P01", [1, 2, 3, 8])).toEqual(Array(4).fill({ stade: 2, peage: 5 }));
  });

  it("à Port-Brume, l’état ne parle ni de Pousses ni de péage", () => {
    const { plateau } = banc("port-brume").partie.etatPublic();
    for (const cle of ["pousses", "peage"]) expect(plateau).not.toHaveProperty(cle);
  });
});

describe("combien de Pousses par joueur", () => {
  it("à 3 et 4 joueurs, deux : la troisième fait faner la plus ancienne", () => {
    for (const humains of [3, 4]) {
      const b = banc("potager", humains);
      expect(poussesParJoueur(b.partie)).toBe(2);
      for (const [i, c] of ["P01", "P04", "P06"].entries()) {
        b.partie.s.tour = 1 + i;
        planter(b, "j1", c);
      }
      expect(b.partie.s.pousses).toEqual([{ caseId: "P04", joueurId: "j1", tour: 2 }, { caseId: "P06", joueurId: "j1", tour: 3 }]);
      expect(evenementsDe(b, "pousse").filter((e) => e.temps === "fanee").map((e) => e.caseId)).toEqual(["P01"]);
    }
  });

  it("un cinquième joueur arrive : qui avait deux Pousses n’en perd qu’une en replantant", () => {
    const b = banc("potager", 5);
    b.partie.s.pousses = [{ caseId: "P01", joueurId: "j1", tour: 1 }, { caseId: "P04", joueurId: "j1", tour: 2 }];
    planter(b, "j1", "P06");
    expect(b.partie.s.pousses.map((x) => x.caseId)).toEqual(["P04", "P06"]);
  });

  it("dès 5 joueurs, une seule : replanter fait faner l’autre et repart d’un semis", () => {
    const b = banc("potager", 5);
    expect(poussesParJoueur(b.partie)).toBe(1);
    planter(b, "j1", "P01");
    planter(b, "j2", "P03");
    b.partie.s.tour += 2;
    expect(publique(b, "P01")).toMatchObject({ stade: 3, peage: 8 });
    planter(b, "j1", "P10");
    expect(b.partie.etatPublic().plateau.pousses).toEqual([
      { caseId: "P03", joueurId: "j2", stade: 3, peage: 8 },
      { caseId: "P10", joueurId: "j1", stade: 1, peage: 3 },
    ]);
  });

  it("à 8 joueurs : 8 Pousses au plus sur 17 cases, donc jamais plus de la moitié", () => {
    const b = banc("potager", 8);
    const cases = b.partie.graphe.ids.filter((c) => ["bleue", "rouge"].includes(b.partie.graphe.type(c)));
    expect(cases).toHaveLength(PLANTABLES);
    for (let tour = 1; tour <= 12; tour++) {
      b.partie.s.tour = tour;
      for (let i = 0; i < 8; i++) {
        const libre = cases[(tour * 5 + i * 3) % PLANTABLES] as IdCase;
        if (empechementPousse(b.partie, libre) === null) planter(b, `j${i + 1}`, libre);
        expect(b.partie.s.pousses.length).toBeLessThanOrEqual(PLANTABLES / 2);
        expect(new Set(b.partie.s.pousses.map((x) => x.joueurId)).size).toBe(b.partie.s.pousses.length);
      }
    }
    expect(b.partie.s.pousses).toHaveLength(8);
  });

  it("une table de 5 qui perd un joueur retrouve deux Pousses chacun ; les Pousses de l’absent fanent", () => {
    const b = banc("potager", 5);
    planter(b, "j5", "P01");
    b.partie.transaction(() => retirerJoueur(b.partie, b.partie.joueur("j5")));
    expect(b.partie.s.pousses).toEqual([]);
    expect(poussesParJoueur(b.partie)).toBe(2);
  });
});

describe("les bots connaissent le vrai péage", () => {
  /** Part de fois, sur 200 tirages, où un bot en P04 prend la boucle plutôt que la Clairière, une Pousse de cet âge en P06. */
  function parLaBoucle(tourPlante: number | null): number {
    const b = banc();
    const p = b.partie;
    p.s.tour = 6;
    p.s.caseBlink = "P16";
    p.s.pousses = tourPlante === null ? [] : [{ caseId: "P06", joueurId: "j2", tour: tourPlante }];
    installer(b, { j1: { position: "P04", pieces: 12, blinks: 4 } });
    const bot = p.joueur("j1");
    bot.tour.routes = [
      { suivante: "P05", chemin: ["P05", "P06"], libelle: "" },
      { suivante: "CS1", chemin: ["CS1", "CS2"], libelle: "" },
    ] as typeof bot.tour.routes;
    let oui = 0;
    for (let i = 0; i < 200; i++) if (routeBot(p, bot) === "P05") oui++;
    return oui;
  }

  it("une citrouille sur la route l’en détourne plus souvent qu’un semis", () => {
    const [rien, semis, citrouille] = [parLaBoucle(null), parLaBoucle(6), parLaBoucle(1)];
    expect(semis).toBeLessThanOrEqual(rien);
    expect(citrouille).toBeLessThan(semis);
  });

  it("il ne sacrifie pas une citrouille que tous vont croiser pour un semis que personne ne croisera", () => {
    const b = banc("potager", 5);
    const p = b.partie;
    p.s.tour = 6;
    installer(b, { j1: { position: "P00" }, j2: { position: "P00" }, j3: { position: "P00" }, j4: { position: "P00" }, j5: { position: "P00" } });
    expect(vautLaPeineDePlanter(p, "j1", "P19")).toBe(true); // aucune Pousse à perdre
    p.s.pousses = [{ caseId: "P01", joueurId: "j1", tour: 1 }];
    expect(vautLaPeineDePlanter(p, "j1", "P19")).toBe(false);
    // L’inverse : tous viennent de passer sa citrouille, ils n’y reviendront pas avant la fin, et arrivent sur la case du semis.
    p.s.toursTotal = 9;
    for (const j of p.s.joueurs) j.position = "P16";
    p.s.pousses = [{ caseId: "P13", joueurId: "j1", tour: 1 }];
    expect(vautLaPeineDePlanter(p, "j1", "P19")).toBe(true);
  });

  it("sur l’ancien plateau, il plante comme avant", () => {
    const b = banc("potager-saturne", 5);
    b.partie.s.pousses = [{ caseId: "P01", joueurId: "j1" }, { caseId: "P02", joueurId: "j1" }];
    expect(vautLaPeineDePlanter(b.partie, "j1", "P05")).toBe(true);
  });
});

describe("le secours", () => {
  it("retirer une Pousse puis annuler la rend avec son âge ; une Pousse posée à la main est un semis", () => {
    const b = banc();
    b.partie.s.tour = 2;
    planter(b, "j1", "P01");
    b.partie.s.tour = 5;
    preparerPlateau(b.partie, { pousse: { case: "P01", joueurId: null } }).appliquer();
    expect(b.partie.s.pousses).toEqual([]);
    preparerAnnulation(b.partie).appliquer();
    expect(b.partie.s.pousses).toEqual([{ caseId: "P01", joueurId: "j1", tour: 2 }]);
    preparerPlateau(b.partie, { pousse: { case: "P03", joueurId: "j2" } }).appliquer();
    expect(publique(b, "P03")).toEqual({ caseId: "P03", joueurId: "j2", stade: 1, peage: 3 });
  });

  it("refuse la seconde Pousse d’un joueur à une table de cinq", () => {
    const b = banc("potager", 5);
    planter(b, "j1", "P01");
    expect(() => preparerPlateau(b.partie, { pousse: { case: "P03", joueurId: "j1" } })).toThrow(/a déjà une Pousse/);
    b.partie.transaction(() => fanerPousse(b.partie, "P01"));
    expect(preparerPlateau(b.partie, { pousse: { case: "P03", joueurId: "j1" } }).annonce).toMatch(/retrouve une Pousse/);
  });
});
