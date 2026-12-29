// La Clairière : le Grand Tournesol (aiguillage payant), la Citerne, et ce que le graphe en sait.
import { PLATEAU_POTAGER_SATURNE, dureeMs, type IdJoueur } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { GRAPHE } from "../src/moteur/plateau.js";
import { REGISTRE_CHAOS } from "../src/cases/chaos/index.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { calculerChoixRoute } from "../src/moteur/route-moteur.js";
import { REGISTRE_OBJETS } from "../src/objets/index.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaPhase, avancerJusquaTour, bancPotager, evenementsDe, installer, lancerDeImpose, sansAttractions, seulEvenement, type Banc } from "./aides.js";

const PRIX = REGLAGES.attractions.tournesol.prix;
const CITERNE = REGLAGES.attractions.citerne;
const TOUTES = new Set([1, 2, 3]);

const pieces = (banc: Banc, id: IdJoueur): number => banc.partie.joueur(id).pieces;
const position = (banc: Banc, id: IdJoueur): string | null => banc.partie.joueur(id).position;
const action = (banc: Banc, id: IdJoueur) => banc.partie.etatPrive(id)?.actionAttendue;
/** Raisons des mouvements de pièces d’un joueur, dans l’ordre. */
const mouvements = (banc: Banc, id: IdJoueur): string[] => evenementsDe(banc, "pieces").filter((e) => e.joueurId === id).map((e) => `${e.delta} ${e.raison}`);

describe("le Grand Tournesol", () => {
  it("change de côté à chaque tour, et l’annonce", () => {
    const banc = bancPotager();
    expect(banc.partie.s.tournesol).toBe("est");
    expect(banc.partie.etatPublic().plateau.tournesol).toEqual({ cote: "est", prix: PRIX });
    avancerJusqua(banc, () => banc.partie.s.tour === 2);
    expect(banc.partie.s.tournesol).toBe("ouest");
    expect(evenementsDe(banc, "tournesol")).toEqual([expect.objectContaining({ vers: "ouest", joueurId: null })]);
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    expect(banc.partie.s.tournesol).toBe("est");
  });

  it("propose les deux sorties, la fermée avec son prix ; la gratuite se prend sans payer", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "CS2", pieces: 20 } });
    lancerDeImpose(banc, 3);
    avancerJusquaEtape(banc, "route", "j1");
    expect(position(banc, "j1")).toBe("C0");
    const a = action(banc, "j1");
    if (a?.type !== "route") throw new Error("pas de question de route");
    expect(a.choix.map(({ direction, aiguillage, prix }) => ({ direction, aiguillage, prix }))).toEqual([
      { direction: "CE1", aiguillage: "est", prix: undefined },
      { direction: "CO1", aiguillage: "ouest", prix: PRIX },
    ]);
    expect(a.choix[1]?.libelle).toMatch(/^Tourner le Tournesol · vers le Verger · 2 cases/);
    banc.partie.agir("j1", { type: "choisir_route", direction: "CE1" });
    avancerJusquaTour(banc, "j2");
    expect(position(banc, "j1")).toBe("CE2");
    expect(mouvements(banc, "j1")).toEqual([`-${REGLAGES.cases.rouge} case rouge`]);
  });

  it("payer tourne le Tournesol pour tout le monde jusqu’à la fin du tour, et l’argent coule dans la Citerne", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "CS2", pieces: 20 }, j2: { position: "CN3", pieces: PRIX - 1 } });
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    const debut = banc.horloge.maintenant();
    banc.partie.agir("j1", { type: "choisir_route", direction: "CO1" });
    expect(pieces(banc, "j1")).toBe(20 - PRIX);
    expect(banc.partie.s.tournesol).toBe("ouest");
    expect(banc.partie.s.citerne).toBe(CITERNE.depart + PRIX);
    expect(evenementsDe(banc, "tournesol")).toEqual([expect.objectContaining({ vers: "ouest", joueurId: "j1" })]);
    expect(action(banc, "j1")?.type).not.toBe("route"); // une seule réponse
    avancerJusqua(banc, () => position(banc, "j1") === "CO1", 60_000, 50);
    expect(banc.horloge.maintenant() - debut).toBeGreaterThanOrEqual(dureeMs("tournesol_tourne") - 50); // le pion attend que la fleur ait tourné
    avancerJusquaTour(banc, "j2");
    // j2 n’a pas de quoi le retourner : pas de question, il suit la route que j1 a ouverte.
    banc.rec.evenements.length = 0;
    lancerDeImpose(banc, 3);
    avancerJusquaTour(banc, "j3");
    expect(position(banc, "j2")).toBe("CO2");
    expect(evenementsDe(banc, "tournesol")).toEqual([]);
    avancerJusqua(banc, () => banc.partie.s.tour === 2);
    expect(banc.partie.s.tournesol).toBe("ouest");
    avancerJusqua(banc, () => banc.partie.s.tour === 3);
    expect(banc.partie.s.tournesol).toBe("est");
  });

  it("sans réponse, le serveur ne dépense jamais : le pion suit la sortie ouverte", () => {
    const banc = bancPotager();
    banc.partie.s.caseBlink = "P37"; // plus près par la sortie fermée
    installer(banc, { j1: { position: "CS2", pieces: 40 } });
    lancerDeImpose(banc, 2);
    avancerJusquaTour(banc, "j2");
    expect(position(banc, "j1")).toBe("CE1");
    expect(mouvements(banc, "j1")).toEqual([`${REGLAGES.cases.bleue} case bleue`]);
  });

  it("un joueur déconnecté n’est jamais arrêté au Tournesol", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "CS2", pieces: 40 } });
    banc.partie.deconnecter("j1");
    avancerJusqua(banc, () => banc.partie.joueur("j1").tour.de !== null || banc.partie.s.joueurActifId !== "j1");
    const routes: string[] = [];
    avancerJusqua(banc, () => {
      if (banc.partie.s.etape === "route" && position(banc, "j1") === "C0") routes.push("question");
      return banc.partie.s.joueurActifId === "j2";
    }, 120_000, 50);
    expect(routes).toEqual([]);
    expect(evenementsDe(banc, "tournesol")).toEqual([]);
  });

  it("arrivé pile sur C0, pas de question ce tour-ci ; elle vient au départ suivant", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "CS2", pieces: 10 } });
    lancerDeImpose(banc, 1);
    avancerJusquaTour(banc, "j2");
    expect(position(banc, "j1")).toBe("C0");
    avancerJusquaTour(banc, "j1");
    installer(banc, { j1: { pieces: 10 } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "route", "j1");
    const a = action(banc, "j1");
    expect(a?.type === "route" && a.choix.map((c) => [c.direction, c.prix])).toEqual([["CE1", PRIX], ["CO1", undefined]]); // tour 2 : ouest
  });

  it("à reculons, le Tournesol ne compte pas : on revient à la Clairière par ses deux sorties, sans payer", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "CO1", pieces: 20, inventaire: ["demi_tour"] } }); // ouest est fermé au tour 1
    banc.partie.agir("j1", { type: "utiliser_objet", objet: "demi_tour" });
    avancerJusqua(banc, () => !banc.partie.attenteTele);
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    expect(position(banc, "j1")).toBe("C0");
    const a = action(banc, "j1");
    expect(a?.type === "route" && a.choix.map((c) => [c.direction, c.prix, c.aiguillage]).sort()).toEqual([["CN3", undefined, undefined], ["CS2", undefined, undefined]]);
  });

  it("le prix est revérifié au moment de la réponse", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "CS2", pieces: PRIX } });
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    installer(banc, { j1: { pieces: PRIX - 1 } });
    expect(() => banc.partie.agir("j1", { type: "choisir_route", direction: "CO1" })).toThrow(/assez de pièces/);
    expect(pieces(banc, "j1")).toBe(PRIX - 1);
    expect(banc.partie.s.etape).toBe("route");
  });

  it("le chemin annoncé tient compte du côté ouvert, et du côté payé", () => {
    const banc = bancPotager();
    const j = banc.partie.joueur("j1");
    installer(banc, { j1: { position: "CN2", pieces: 0 } });
    banc.partie.s.pasRestants = 4;
    expect(calculerChoixRoute(banc.partie, j).map((c) => c.chemin.join(">"))).toEqual(["CN3>C0>CE1>CE2"]);
    banc.partie.s.tournesol = "ouest";
    expect(calculerChoixRoute(banc.partie, j).map((c) => c.chemin.join(">"))).toEqual(["CN3>C0>CO1>CO2"]);
  });

  it("explique le Tournesol au premier joueur qui a le choix, une seule fois", () => {
    const banc = bancPotager({ notions: true });
    banc.partie.s.notionsVues = [];
    installer(banc, { j1: { position: "CS2", pieces: 20 } });
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    expect(evenementsDe(banc, "notion").filter((e) => e.notion === "tournesol")).toHaveLength(1);
    expect(banc.partie.s.notionsVues).toContain("tournesol");
  });
});

describe("le graphe et la Clairière", () => {
  it("sorties : la route ouverte seulement, les deux si aucun côté n’est donné ; rien à reculons", () => {
    expect(GRAPHE.suivantsOuverts("C0", "avant", TOUTES, "est")).toEqual(["CE1"]);
    expect(GRAPHE.suivantsOuverts("C0", "avant", TOUTES, "ouest")).toEqual(["CO1"]);
    expect(GRAPHE.suivantsOuverts("C0", "avant", TOUTES)).toEqual(["CE1", "CO1"]);
    expect(GRAPHE.suivantsOuverts("CO1", "arriere", TOUTES, "est")).toEqual(["C0"]);
    expect(GRAPHE.routes("CS2", 3, "avant", TOUTES, "ouest")).toEqual([["C0", "CO1", "CO2"]]);
  });

  it("distance : la plus courte, tout ouvert, égale à celle d’un parcours en largeur refait à part", () => {
    for (const a of GRAPHE.ids) {
      const vus = new Map<string, number>([[a, 0]]);
      const file = [a];
      for (let i = 0; i < file.length; i++) {
        const n = file[i]!;
        for (const l of PLATEAU_POTAGER_SATURNE.liens) {
          if (l.de !== n || vus.has(l.vers)) continue;
          vus.set(l.vers, vus.get(n)! + 1);
          file.push(l.vers);
        }
      }
      for (const b of GRAPHE.ids) expect(GRAPHE.distance(a, b)).toBe(vus.get(b) ?? 99);
    }
  });

  it("l’événement Recul ne fait jamais passer par la Clairière ni par la route extérieure", () => {
    for (const depart of ["P09", "P16", "P18", "P28", "P36", "P38", "P04", "P34"]) {
      for (let n = 1; n <= 6; n++) expect(GRAPHE.reculerSurAnneau(depart, n)).toMatch(/^P/);
    }
    expect(GRAPHE.reculerSurAnneau("CE2", 2)).toMatch(/^C0$/); // parti de la Clairière, il en remonte la route
  });

  it("caseDevant peut tomber derrière les deux sorties", () => {
    const banc = bancPotager();
    const vues = new Set<string>();
    for (let i = 0; i < 80; i++) vues.add(banc.partie.graphe.caseDevant("CS2", 2, (l) => banc.partie.rng.choisir(l)) ?? "");
    expect([...vues].sort()).toEqual(["CE1", "CO1"]);
  });
});

describe("la Citerne", () => {
  it("commence à 10 ; une case rouge y coule", () => {
    const banc = bancPotager();
    expect(banc.partie.etatPublic().plateau.citerne).toBe(CITERNE.depart);
    installer(banc, { j1: { position: "P02", pieces: 8 } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "route", "j1");
    banc.partie.agir("j1", { type: "choisir_route", direction: "P03" });
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.s.citerne).toBe(CITERNE.depart + REGLAGES.cases.rouge);
    expect(evenementsDe(banc, "citerne")).toEqual([expect.objectContaining({ joueurId: "j1", delta: REGLAGES.cases.rouge, total: CITERNE.depart + REGLAGES.cases.rouge })]);
  });

  it("ne reçoit que ce qui est vraiment perdu, et ne déborde pas", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 1 }, j2: { pieces: 100 } });
    banc.partie.transaction(() => banc.partie.api.perdrePieces("j1", 8, "essai"));
    expect(banc.partie.s.citerne).toBe(CITERNE.depart + 1);
    banc.partie.transaction(() => banc.partie.api.perdrePieces("j2", 90, "essai"));
    expect(banc.partie.s.citerne).toBe(CITERNE.max);
    expect(pieces(banc, "j2")).toBe(10); // le trop-plein est perdu, pas rendu
  });

  it("pertes vers la banque : braquage et impôt ; vols et échanges : rien", () => {
    const verse = (id: string): number => {
      const banc = bancPotager();
      installer(banc, { j1: { pieces: 30 }, j2: { pieces: 60 }, j3: { pieces: 5 } });
      const params = REGLAGES.chaos.find((c) => c.id === id)!;
      const avant = banc.partie.s.joueurs.reduce((t, j) => t + j.pieces, 0);
      banc.partie.transaction(() => REGISTRE_CHAOS.get(id)!.preparer({ api: banc.partie.api, joueur: banc.partie.joueur("j1"), params }).appliquer());
      const apres = banc.partie.s.joueurs.reduce((t, j) => t + j.pieces, 0);
      const coule = banc.partie.s.citerne - CITERNE.depart;
      if (coule > 0) expect(coule).toBe(avant - apres); // rien n’est créé ni perdu en route
      return coule;
    };
    for (const id of ["braquage", "impot"]) expect(verse(id), id).toBeGreaterThan(0);
    for (const id of ["troc_total", "robin"]) expect(verse(id), id).toBe(0);
    const banc = bancPotager();
    installer(banc, { j1: { position: "P05" }, j2: { position: "P06", pieces: 20 } });
    const main = REGISTRE_OBJETS.get("main_baladeuse")!;
    expect(main).toBeDefined();
    installer(banc, { j1: { inventaire: ["main_baladeuse"] } });
    banc.partie.agir("j1", { type: "utiliser_objet", objet: "main_baladeuse", cible: "j2" });
    expect(pieces(banc, "j2")).toBeLessThan(20);
    expect(banc.partie.s.citerne).toBe(CITERNE.depart);
  });

  it("Station et Blink : l’argent n’y va pas", () => {
    const banc = bancPotager();
    banc.partie.s.caseBlink = "P01";
    installer(banc, { j1: { position: "P00", pieces: 60 } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "blink", "j1");
    banc.partie.agir("j1", { type: "repondre_blink", acheter: true });
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.joueur("j1").blinks).toBe(1);
    expect(pieces(banc, "j1")).toBeLessThan(60);
    expect(banc.partie.s.citerne).toBe(CITERNE.depart);
  });

  it("Grand arrosage : un seul versement pour tous les arrosés", () => {
    const banc = bancPotager({ partie: { reglages: seulEvenement("grand_arrosage", { tour: 1 }) } });
    const zone = banc.partie.s.evenement;
    expect(zone).not.toBeNull();
    avancerJusquaPhase(banc, "transition_mini_jeu");
    installer(banc, { j1: { position: "P05", pieces: 20 }, j2: { position: "P06", pieces: 20 }, j3: { position: "P15", pieces: 20 } });
    if (banc.partie.s.evenement) banc.partie.s.evenement.quartier = "potager";
    banc.rec.evenements.length = 0;
    const avant = banc.partie.s.citerne;
    avancerJusqua(banc, () => evenementsDe(banc, "citerne").length > 0 || banc.partie.s.tour === 3);
    const versements = evenementsDe(banc, "citerne").filter((e) => e.joueurId === null);
    expect(versements).toHaveLength(1);
    const perdues = -evenementsDe(banc, "pieces").filter((e) => /arrosage/i.test(e.raison) && e.delta < 0).reduce((t, e) => t + e.delta, 0);
    expect(perdues).toBeGreaterThan(0);
    expect(versements[0]?.delta).toBe(Math.min(perdues, CITERNE.max - avant));
  });

  it("s’arrêter pile dessus prend tout, elle repart de 5 ; passer ne donne rien", () => {
    const banc = bancPotager();
    banc.partie.s.citerne = 23;
    installer(banc, { j1: { position: "CS2", pieces: 0 }, j2: { position: "CS2", pieces: 0 } });
    lancerDeImpose(banc, 2); // passe
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "citerne_videe")).toEqual([]);
    lancerDeImpose(banc, 1); // pile
    avancerJusquaTour(banc, "j3");
    expect(pieces(banc, "j2")).toBe(23);
    expect(banc.partie.s.citerne).toBe(CITERNE.reste);
    expect(evenementsDe(banc, "citerne_videe")).toEqual([expect.objectContaining({ joueurId: "j2", montant: 23, total: CITERNE.reste })]);
  });

  it("attractions coupées : deux sorties gratuites, ni Citerne ni Tournesol dans l’état public", () => {
    const banc = bancPotager({ partie: { reglages: sansAttractions() } });
    installer(banc, { j1: { position: "CS2", pieces: 0 } });
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    const a = action(banc, "j1");
    expect(a?.type === "route" && a.choix.map((c) => [c.direction, c.prix])).toEqual([["CE1", undefined], ["CO1", undefined]]);
    expect(banc.partie.etatPublic().plateau.citerne).toBeUndefined();
    expect(banc.partie.etatPublic().plateau.tournesol).toBeUndefined();
  });
});
