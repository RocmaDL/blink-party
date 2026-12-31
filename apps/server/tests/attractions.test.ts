// Les attractions de quartier : Serre et Graine, Pousses, Lunette, Pie, Cueillette. Et ce qui vaut pour toutes : la halte,
// l’attente, l’absent, le bot, la reprise.
import { LIBELLE_QUARTIER, PLATEAU_POTAGER_SATURNE, dureeMs, type IdJoueur, type OptionAttraction } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { REGISTRE_ATTRACTIONS } from "../src/attractions/index.js";
import { parserAction } from "../src/moteur/actions.js";
import { attractionOuverte } from "../src/moteur/attraction-moteur.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { NOTIONS } from "../src/moteur/notions.js";
import { Partie } from "../src/moteur/partie.js";
import { retirerJoueur } from "../src/moteur/recompenses.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { mettreEnPause, preparerConfier, reprendre } from "../src/moteur/secours.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, bancPotager, entrerALaHalte, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

const A = REGLAGES.attractions;
const PRIX_GRAINE = REGLAGES.objets["graine"]!.prix;

const j = (banc: Banc, id: IdJoueur) => banc.partie.joueur(id);
const action = (banc: Banc, id: IdJoueur) => banc.partie.etatPrive(id)?.actionAttendue;
const mouvements = (banc: Banc, id: IdJoueur): string[] => evenementsDe(banc, "pieces").filter((e) => e.joueurId === id).map((e) => `${e.delta} ${e.raison}`);
const options = (banc: Banc): OptionAttraction[] => banc.partie.etatPublic().attraction?.options ?? [];
const option = (banc: Banc, id: string): OptionAttraction | undefined => options(banc).find((o) => o.id === id);
const choisir = (banc: Banc, id: IdJoueur, choix: string): void => banc.partie.agir(id, { type: "choisir_attraction", option: choix });

/** j1, juste avant l’attraction, avance de `de` cases et accepte d’y entrer : la télé montre son arrivée. */
function arriver(banc: Banc, depart: string, de: number, route?: string): void {
  installer(banc, { j1: { position: depart } });
  lancerDeImpose(banc, de);
  if (route) {
    avancerJusquaEtape(banc, "route", "j1");
    banc.partie.agir("j1", { type: "choisir_route", direction: route });
  }
  entrerALaHalte(banc);
  expect(banc.partie.s.etape).toBe("attraction");
}

/** Le même, une fois la question ouverte. */
function halte(banc: Banc, depart: string, de: number, route?: string): void {
  arriver(banc, depart, de, route);
  avancerJusqua(banc, () => attractionOuverte(banc.partie, j(banc, "j1")), 5_000, 50);
}

describe("la halte, pour toutes les attractions", () => {
  it("chaque type de case d’attraction du plateau a son module, sa notion et ses réglages", () => {
    expect([...REGISTRE_ATTRACTIONS.keys()].sort()).toEqual(["cueillette", "lunette", "pie", "serre"]);
    for (const m of REGISTRE_ATTRACTIONS.values()) {
      expect(PLATEAU_POTAGER_SATURNE.cases.filter((c) => c.type === m.typeCase), m.id).toHaveLength(1);
      expect(NOTIONS, m.id).toHaveProperty(m.id);
      expect(A, m.id).toHaveProperty(m.id === "serre" ? "pousses" : m.id);
    }
  });

  it("en passant : la question s’ouvre, « passer » laisse finir les pas ; une seule halte par tour", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 30 } });
    halte(banc, "P02", 3, "B1a");
    expect(j(banc, "j1").position).toBe("B1a");
    expect(banc.partie.s.pasRestants).toBe(2);
    expect(evenementsDe(banc, "attraction")).toEqual([expect.objectContaining({ joueurId: "j1", attraction: "serre", caseId: "B1a" })]);
    expect(action(banc, "j1")?.type).toBe("attraction");
    expect(action(banc, "j2")?.type).toBe("attente");
    expect(() => choisir(banc, "j2", "graine")).toThrow(/pas ton tour/);
    choisir(banc, "j1", "passer");
    avancerJusquaEtape(banc, "route", "j1"); // B1b : une autre fourche
    banc.partie.agir("j1", { type: "choisir_route", direction: "B1c" });
    avancerJusquaTour(banc, "j2");
    expect(j(banc, "j1").position).toBe("B1c");
    expect(j(banc, "j1").pieces).toBe(30);
    expect(evenementsDe(banc, "attraction")).toHaveLength(1);
  });

  it("la question attend que la télé ait montré l’arrivée", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 30 } });
    arriver(banc, "P02", 1, "B1a");
    expect(action(banc, "j1")?.type).toBe("attente");
    expect(banc.partie.etatPublic()).toMatchObject({ phaseFinA: null, attente: null });
    avancerJusqua(banc, () => attractionOuverte(banc.partie, j(banc, "j1")), 5_000, 50);
    expect(action(banc, "j1")?.type).toBe("attraction");
    expect(banc.partie.etatPublic()).toMatchObject({ phaseFinA: null, attente: { joueurs: ["j1"] } });
  });

  it("à l’arrivée aussi, mais une fois seulement", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 30 } });
    halte(banc, "P02", 1, "B1a");
    choisir(banc, "j1", "graine");
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "attraction")).toHaveLength(1);
    expect(j(banc, "j1").inventaire).toEqual(["graine"]);
  });

  it("rien à y faire : le pion passe sans s’arrêter ; pile dessus, le jeu le dit sans jouer d’arrivée", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "P02", pieces: PRIX_GRAINE - 1 }, j2: { position: "P02", pieces: 0 } });
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    banc.partie.agir("j1", { type: "choisir_route", direction: "B1a" });
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "attraction")).toEqual([]);
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "route", "j2");
    banc.partie.agir("j2", { type: "choisir_route", direction: "B1a" });
    avancerJusquaTour(banc, "j3");
    expect(evenementsDe(banc, "attraction")).toEqual([]);
    expect(evenementsDe(banc, "message").map((e) => e.texte)).toContain("Rien à ta portée pour l’instant.");
    expect(j(banc, "j2").pieces).toBe(0);
  });

  it("sans réponse, la question attend ; le Capitaine passe, et rien n’est acheté", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 30 } });
    halte(banc, "P02", 1, "B1a");
    banc.horloge.avancer(10 * 60_000);
    expect(attractionOuverte(banc.partie, j(banc, "j1"))).toBe(true);
    banc.partie.passerAttente(banc.capitaine);
    expect(banc.partie.s.etape).not.toBe("attraction");
    expect(j(banc, "j1").inventaire).toEqual([]);
    expect(j(banc, "j1").pieces).toBe(30);
  });

  it("un joueur absent ne fait jamais halte ; s’il décroche pendant la halte, elle s’achève en 1,5 s", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "B3b", pieces: 0 }, j2: { pieces: 9 } });
    banc.partie.deconnecter("j1");
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "attraction")).toEqual([]);

    const autre = bancPotager();
    installer(autre, { j1: { pieces: 30 } });
    halte(autre, "P02", 1, "B1a");
    autre.partie.deconnecter("j1");
    const debut = autre.horloge.maintenant();
    avancerJusqua(autre, () => autre.partie.s.etape !== "attraction", 60_000, 50);
    expect(autre.horloge.maintenant() - debut).toBeLessThanOrEqual(dureeMs("auto_absent") + 100);
  });

  it("un joueur confié à un bot en pleine halte : le bot répond", () => {
    const banc = bancPotager({ partie: { botsActifs: true } });
    installer(banc, { j1: { pieces: 0 }, j2: { pieces: 9 }, j3: { pieces: 12 } });
    halte(banc, "B3b", 1);
    preparerConfier(banc.partie, "j1").appliquer();
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "pie")).toHaveLength(1);
  });

  it("un joueur qui quitte en pleine halte ne bloque pas la partie", () => {
    const banc = bancPotager({ humains: 4 });
    installer(banc, { j1: { pieces: 30 } });
    halte(banc, "P02", 3, "B1a");
    banc.partie.quitter("j1");
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.s.attraction).toBeNull();
  });

  it("la pause garde la question ouverte, la reprise la rend", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 30 } });
    halte(banc, "P02", 1, "B1a");
    banc.horloge.avancer(3000);
    mettreEnPause(banc.partie, null);
    banc.horloge.avancer(120_000);
    expect(attractionOuverte(banc.partie, j(banc, "j1"))).toBe(true);
    reprendre(banc.partie);
    choisir(banc, "j1", "graine");
    expect(j(banc, "j1").inventaire).toEqual(["graine"]);
  });

  it("redémarrage en pleine halte : le tour reprend à son début, bourse et sac d’avant", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 30 } });
    avancerJusquaTour(banc, "j2");
    installer(banc, { j2: { position: "P02", pieces: 30 } });
    banc.partie.modifierPointReprise((e) => {
      const x = e.joueurs.find((y) => y.id === "j2")!;
      x.position = "P02";
      x.pieces = 30;
    });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "route", "j2");
    banc.partie.agir("j2", { type: "choisir_route", direction: "B1a" });
    entrerALaHalte(banc, "j2");
    avancerJusqua(banc, () => attractionOuverte(banc.partie, j(banc, "j2")), 60_000, 50);
    choisir(banc, "j2", "graine");
    const horloge = new HorlogeSimulee();
    const p = Partie.restaurer({ code: "ABCD", horloge }, JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur);
    expect(p.s.attraction).toBeNull();
    expect(p.joueur("j2")).toMatchObject({ position: "P02", pieces: 30, inventaire: [] });
    expect(p.joueur("j2").tour.attractions).toEqual([]);
  });

  it("le message réseau est vérifié ; une réponse inconnue ou hors de portée est refusée sans rien coûter", () => {
    expect(parserAction({ type: "choisir_attraction", option: "passer" })).toEqual({ type: "choisir_attraction", option: "passer" });
    expect(() => parserAction({ type: "choisir_attraction" })).toThrow();
    expect(() => parserAction({ type: "choisir_attraction", option: "x".repeat(81) })).toThrow();
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 0 }, j2: { pieces: 9, blinks: 1 }, j3: { pieces: 0 } });
    halte(banc, "B3b", 1);
    expect(() => choisir(banc, "j1", "pieces:j9")).toThrow(/pas proposée/);
    expect(() => choisir(banc, "j1", "blink:j2")).toThrow(/Il te manque/);
    expect(() => choisir(banc, "j1", "pieces:j3")).toThrow(/Aucune pièce/);
    expect(attractionOuverte(banc.partie, j(banc, "j1"))).toBe(true);
  });

  it("la question attend que la notion soit lue", () => {
    const banc = bancPotager({ notions: true });
    banc.partie.s.notionsVues = [];
    installer(banc, { j1: { pieces: 30 } });
    arriver(banc, "P02", 1, "B1a");
    expect(evenementsDe(banc, "notion").map((e) => e.notion)).toContain("serre");
    expect(action(banc, "j1")?.type).toBe("attente");
    avancerJusqua(banc, () => attractionOuverte(banc.partie, j(banc, "j1")), 60_000, 50);
    expect(action(banc, "j1")?.type).toBe("attraction");
  });
});

describe("la Serre, la Graine et les Pousses", () => {
  it("vend une Graine, l’argent coule dans la Citerne ; la Station n’en vend pas", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 12 } });
    halte(banc, "P02", 1, "B1a");
    expect(options(banc)).toEqual([expect.objectContaining({ id: "graine", prix: PRIX_GRAINE, disponible: true })]);
    choisir(banc, "j1", "graine");
    expect(j(banc, "j1").pieces).toBe(12 - PRIX_GRAINE);
    expect(banc.partie.s.citerne).toBe(A.citerne.depart + PRIX_GRAINE);
    expect(evenementsDe(banc, "objet_gagne")).toEqual([expect.objectContaining({ joueurId: "j1", source: "serre" })]);
    installer(banc, { j2: { position: "P06", pieces: 40 } });
    avancerJusquaTour(banc, "j2");
    lancerDeImpose(banc, 1);
    entrerALaHalte(banc, "j2");
    expect(banc.partie.s.station?.offres.map((o) => o.objet)).not.toContain("graine");
  });

  it("sac plein : la Serre ne se propose pas, et le jeu dit qu’il n’y a rien à portée", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "P02", pieces: 40, inventaire: ["bouclier", "bouclier", "bouclier"] } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "route", "j1");
    banc.partie.agir("j1", { type: "choisir_route", direction: "B1a" });
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "attraction")).toEqual([]);
    expect(evenementsDe(banc, "message").map((e) => e.texte)).toContain("Rien à ta portée pour l’instant.");
    expect(j(banc, "j1").pieces).toBe(40);
  });

  /** j1 plante une Graine sur sa case, au début de son tour. */
  function planter(banc: Banc, id: IdJoueur, caseId: string): void {
    installer(banc, { [id]: { position: caseId, inventaire: ["graine"] } });
    banc.partie.agir(id, { type: "utiliser_objet", objet: "graine" });
  }

  it("se plante sur une case bleue ou rouge, sans Pousse ; ailleurs elle n’est pas proposée", () => {
    const banc = bancPotager();
    for (const [caseId, oui] of [["P05", true], ["P06", true], ["P04", false], ["P07", false], ["C0", false], ["D0", false]] as const) {
      installer(banc, { j1: { position: caseId, inventaire: ["graine"] } });
      const a = action(banc, "j1");
      expect(a?.type === "mon_tour" && a.objetsUtilisables.includes("graine")).toBe(oui);
    }
    expect(() => banc.partie.agir("j1", { type: "utiliser_objet", objet: "graine" })).toThrow(/case bleue ou rouge/);
    expect(j(banc, "j1").inventaire).toEqual(["graine"]);
    banc.partie.s.pousses = [{ caseId: "P05", joueurId: "j2" }];
    installer(banc, { j1: { position: "P05" } });
    expect(() => banc.partie.agir("j1", { type: "utiliser_objet", objet: "graine" })).toThrow(/déjà une Pousse/);
  });

  it("qui passe dessus paie, à chaque Pousse ; le propriétaire passe gratuitement", () => {
    const banc = bancPotager();
    planter(banc, "j1", "P05");
    expect(banc.partie.etatPublic().plateau.pousses).toEqual([{ caseId: "P05", joueurId: "j1", stade: 2, peage: A.pousses.peage }]);
    expect(evenementsDe(banc, "pousse")).toEqual([expect.objectContaining({ joueurId: "j1", caseId: "P05", temps: "plantee" })]);
    banc.partie.s.pousses.push({ caseId: "P06", joueurId: "j3" });
    installer(banc, { j1: { pieces: 0 }, j2: { position: "P04", pieces: 20 }, j3: { pieces: 0 } });
    avancerJusqua(banc, () => !banc.partie.attenteTele);
    lancerDeImpose(banc, 3);
    avancerJusquaTour(banc, "j2");
    expect(mouvements(banc, "j1")).toEqual([]); // passé sur P06 sans un sou : rien à payer
    lancerDeImpose(banc, 3);
    avancerJusquaTour(banc, "j3");
    const peage = A.pousses.peage;
    expect(evenementsDe(banc, "peage").map((e) => [e.joueurId, e.proprietaireId, e.caseId, e.montant])).toEqual([["j2", "j1", "P05", peage], ["j2", "j3", "P06", peage]]);
    expect(j(banc, "j2").pieces).toBe(20 - 2 * peage);
    expect(j(banc, "j1").pieces).toBe(peage);
    expect(banc.partie.s.citerne).toBe(A.citerne.depart); // un péage n’est pas perdu
  });

  it("qui a moins paie ce qu’il a", () => {
    const banc = bancPotager();
    banc.partie.s.pousses = [{ caseId: "P05", joueurId: "j2" }];
    installer(banc, { j1: { position: "P04", pieces: 1 }, j2: { pieces: 0 } });
    lancerDeImpose(banc, 3);
    avancerJusquaTour(banc, "j2");
    expect(j(banc, "j2").pieces).toBe(1);
    expect(j(banc, "j1").pieces).toBe(0);
  });

  it("la troisième Pousse fait faner la plus ancienne", () => {
    const banc = bancPotager();
    banc.partie.s.pousses = [{ caseId: "P01", joueurId: "j1" }, { caseId: "P11", joueurId: "j2" }, { caseId: "P02", joueurId: "j1" }];
    planter(banc, "j1", "P05");
    expect(banc.partie.s.pousses).toEqual([{ caseId: "P11", joueurId: "j2" }, { caseId: "P02", joueurId: "j1" }, { caseId: "P05", joueurId: "j1" }]);
    expect(evenementsDe(banc, "pousse").map((e) => [e.caseId, e.temps])).toEqual([["P01", "fanee"], ["P05", "plantee"]]);
  });

  it("Blink sur la même case : l’achat passe avant le péage", () => {
    const banc = bancPotager();
    const prix = banc.partie.api.prixBlink("j1");
    banc.partie.s.caseBlink = "P05";
    banc.partie.s.pousses = [{ caseId: "P05", joueurId: "j2" }];
    installer(banc, { j1: { position: "P04", pieces: prix }, j2: { pieces: 0 } });
    lancerDeImpose(banc, 3);
    avancerJusquaEtape(banc, "blink", "j1");
    banc.partie.agir("j1", { type: "repondre_blink", acheter: true });
    avancerJusquaTour(banc, "j2");
    expect(j(banc, "j1").blinks).toBe(1);
    expect(j(banc, "j2").pieces).toBe(0); // il ne restait rien pour le péage

    const riche = bancPotager();
    riche.partie.s.caseBlink = "P05";
    riche.partie.s.pousses = [{ caseId: "P05", joueurId: "j2" }];
    installer(riche, { j1: { position: "P04", pieces: prix + 10 }, j2: { pieces: 0 } });
    lancerDeImpose(riche, 1);
    avancerJusquaEtape(riche, "blink", "j1");
    expect(evenementsDe(riche, "peage")).toEqual([]);
    riche.partie.agir("j1", { type: "repondre_blink", acheter: true });
    avancerJusquaTour(riche, "j2");
    expect(j(riche, "j2").pieces).toBe(A.pousses.peage);
    const ordre = riche.rec.evenements.map((e) => e.type).filter((t) => t === "blink_achete" || t === "peage");
    expect(ordre).toEqual(["blink_achete", "peage"]);
  });

  it("un joueur retiré de la partie emporte ses Pousses", () => {
    const banc = bancPotager({ humains: 4 });
    banc.partie.s.pousses = [{ caseId: "P05", joueurId: "j3" }, { caseId: "P11", joueurId: "j2" }];
    banc.partie.transaction(() => retirerJoueur(banc.partie, j(banc, "j3")));
    expect(banc.partie.s.pousses).toEqual([{ caseId: "P11", joueurId: "j2" }]);
    expect(evenementsDe(banc, "pousse")).toEqual([expect.objectContaining({ caseId: "P05", temps: "fanee" })]);
  });
});

describe("la Lunette", () => {
  it("ne propose que les quartiers où le Blink a une place permise, et l’y envoie", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 30 }, j2: { position: "P30" }, j3: { position: "P31" } });
    halte(banc, "B2b", 2);
    const graphe = banc.partie.graphe;
    for (const o of options(banc)) {
      expect(o).toMatchObject({ prix: A.lunette.prix, disponible: true });
      expect(o.libelle.toLowerCase()).toBe(LIBELLE_QUARTIER[o.quartier!].toLowerCase());
    }
    const voulue = options(banc).find((o) => o.quartier === "potager") ?? options(banc)[0]!;
    const avant = banc.partie.s.caseBlink;
    choisir(banc, "j1", voulue.id);
    const ou = banc.partie.s.caseBlink;
    expect(ou).not.toBe(avant);
    expect(graphe.plateau.cases.find((c) => c.id === ou)?.quartier).toBe(voulue.quartier);
    for (const x of banc.partie.s.joueurs) expect(graphe.distance(x.position!, ou)).toBeGreaterThanOrEqual(5);
    expect(evenementsDe(banc, "blink_deplace")).toEqual([expect.objectContaining({ de: avant, vers: ou })]);
    expect(j(banc, "j1").pieces).toBe(30 - A.lunette.prix);
    expect(banc.partie.s.citerne).toBe(A.citerne.depart + A.lunette.prix);
  });

  it("sans de quoi payer, le pion passe", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "B2b", pieces: A.lunette.prix - 1 } });
    lancerDeImpose(banc, 2);
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "attraction")).toEqual([]);
  });

  it("jamais une place sur un joueur ni à moins de cinq cases devant lui, où que soient les joueurs", () => {
    for (let graine = 1; graine <= 25; graine++) {
      const banc = bancPotager({ humains: 5, graine });
      const cases = banc.partie.graphe.destinations();
      const alea = banc.partie.rng;
      installer(banc, { j1: { pieces: 30 }, j2: { position: alea.choisir(cases) }, j3: { position: alea.choisir(cases) }, j4: { position: alea.choisir(cases) }, j5: { position: alea.choisir(cases) } });
      halte(banc, "B2b", 1);
      const libres = options(banc);
      if (libres.length === 0) continue;
      choisir(banc, "j1", alea.choisir(libres).id);
      for (const x of banc.partie.s.joueurs) expect(banc.partie.graphe.distance(x.position!, banc.partie.s.caseBlink)).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("la Pie", () => {
  it("vole des pièces, gratuitement, à la victime choisie", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 0 }, j2: { pieces: 20 }, j3: { pieces: 2 } });
    halte(banc, "B3b", 1);
    expect(option(banc, "pieces:j2")).toMatchObject({ disponible: true, joueurId: "j2" });
    expect(option(banc, "pieces:j3")).toMatchObject({ disponible: true, detail: "2\u00a0pièces" });
    choisir(banc, "j1", "pieces:j3");
    expect(evenementsDe(banc, "pie")).toEqual([expect.objectContaining({ voleurId: "j1", victimeId: "j3", montant: 2 })]);
    expect([j(banc, "j1").pieces, j(banc, "j2").pieces, j(banc, "j3").pieces]).toEqual([2, 20, 0]);
    expect(banc.partie.s.citerne).toBe(A.citerne.depart);
  });

  it("vole un Blink au prix fort, puis la victime est protégée deux tours", () => {
    const banc = bancPotager();
    const prix = banc.partie.api.prixBlink("j1") + A.pie.supplement_blink;
    installer(banc, { j1: { pieces: prix }, j2: { pieces: 20, blinks: 2 } });
    halte(banc, "B3b", 1);
    expect(option(banc, "blink:j2")).toMatchObject({ prix, disponible: true });
    expect(option(banc, "blink:j3")).toMatchObject({ disponible: false, raison: "Aucun Blink" });
    choisir(banc, "j1", "blink:j2");
    expect(j(banc, "j1")).toMatchObject({ blinks: 1, pieces: 0 });
    expect(j(banc, "j2")).toMatchObject({ blinks: 1, pieces: 20, immuniteVol: REGLAGES.cases.vol_blink.immunite_tours });
    expect(evenementsDe(banc, "blink_vole")).toHaveLength(1);
    expect(evenementsDe(banc, "scene").map((e) => e.nom)).toContain("vol_blink");
    expect(banc.partie.s.citerne).toBe(A.citerne.depart); // le prix d’un Blink n’y coule pas
    avancerJusquaTour(banc, "j2");
    installer(banc, { j2: { position: "P05" }, j3: { position: "B3b", pieces: 60 } });
    avancerJusquaTour(banc, "j3");
    lancerDeImpose(banc, 1);
    entrerALaHalte(banc, "j3");
    expect(option(banc, "blink:j2")).toMatchObject({ disponible: false, raison: "Protégé" });
    expect(option(banc, "pieces:j2")).toMatchObject({ disponible: false, raison: "Protégé" });
  });

  it("impossible avec quatre Blinks, contre un Bouclier ou un joueur en veille ; le Bouclier reste", () => {
    const banc = bancPotager({ humains: 4 });
    installer(banc, { j1: { pieces: 90, blinks: 4 }, j2: { pieces: 9, blinks: 1 }, j3: { pieces: 9, blinks: 1 }, j4: { pieces: 9, blinks: 1 } });
    j(banc, "j2").tour.modif.bouclier = true;
    banc.partie.deconnecter("j3");
    avancerJusqua(banc, () => banc.partie.estVeille(j(banc, "j3")) || banc.partie.s.tour > 4, 3_600_000);
    if (!banc.partie.estVeille(j(banc, "j3"))) throw new Error("j3 devrait être en veille");
    avancerJusquaTour(banc, "j1");
    j(banc, "j2").tour.modif.bouclier = true;
    installer(banc, { j1: { blinks: 4, pieces: 90 }, j2: { pieces: 9 }, j3: { pieces: 9 }, j4: { pieces: 9 } });
    halte(banc, "B3b", 1);
    expect(option(banc, "pieces:j2")).toMatchObject({ disponible: false, raison: "Protégé" });
    expect(option(banc, "pieces:j3")).toMatchObject({ disponible: false, raison: "En veille" });
    expect(option(banc, "pieces:j4")).toMatchObject({ disponible: true });
    expect(option(banc, "blink:j4")).toMatchObject({ disponible: false, raison: "Tu as déjà 4\u00a0Blinks" });
    expect(j(banc, "j2").tour.modif.bouclier).toBe(true);
  });

  it("personne à voler : le pion passe", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "B3b", pieces: 10 }, j2: { pieces: 0 }, j3: { pieces: 0 } });
    lancerDeImpose(banc, 2);
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "attraction")).toEqual([]);
  });
});

describe("la Cueillette", () => {
  /** Fixe les pommes : la véreuse sort à la `rang`-ième cueillette (0 : jamais). */
  function truquer(banc: Banc, rang: number): void {
    const rng = banc.partie.rng;
    const origine = rng.entier.bind(rng);
    let cueillies = 0;
    rng.entier = (min: number, max: number) => {
      if (banc.partie.s.etape !== "attraction") return origine(min, max);
      cueillies += 1;
      return cueillies === rang ? 1 : max > 1 ? 2 : 1;
    };
  }
  const suivante = (banc: Banc): void => avancerJusqua(banc, () => attractionOuverte(banc.partie, j(banc, "j1")) || banc.partie.s.etape !== "attraction", 60_000, 50);

  it("remplit le panier pomme par pomme, puis le garde", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 0 } });
    halte(banc, "B4a", 1);
    truquer(banc, 0);
    expect(options(banc).map((o) => o.id)).toEqual(["cueillir"]);
    choisir(banc, "j1", "cueillir");
    expect(action(banc, "j1")?.type).toBe("attente"); // la télé montre la pomme
    expect(banc.partie.etatPublic().attraction?.cueillette).toEqual({ panier: A.cueillette.par_pomme, cueillies: 1, pommes: A.cueillette.pommes });
    suivante(banc);
    expect(options(banc).map((o) => o.id)).toEqual(["cueillir", "garder"]);
    choisir(banc, "j1", "cueillir");
    suivante(banc);
    choisir(banc, "j1", "garder");
    expect(j(banc, "j1").pieces).toBe(2 * A.cueillette.par_pomme);
    expect(evenementsDe(banc, "cueillette").map((e) => [e.temps, e.bonne, e.panier])).toEqual([
      ["pomme", true, A.cueillette.par_pomme],
      ["pomme", true, 2 * A.cueillette.par_pomme],
      ["fin", true, 2 * A.cueillette.par_pomme],
    ]);
  });

  it("la pomme véreuse fait tout perdre, et rien de plus", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 7 } });
    halte(banc, "B4a", 2);
    truquer(banc, 2);
    choisir(banc, "j1", "cueillir");
    suivante(banc);
    choisir(banc, "j1", "cueillir");
    expect(evenementsDe(banc, "cueillette").at(-1)).toMatchObject({ temps: "fin", bonne: false, panier: 0 });
    expect(j(banc, "j1").pieces).toBe(7);
    expect(banc.partie.s.citerne).toBe(A.citerne.depart); // ce panier n’a jamais été à lui
    avancerJusquaTour(banc, "j2");
    expect(j(banc, "j1").position).toBe("B4c");
  });

  it("après cinq bonnes pommes, le panier est gardé d’office", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 0 } });
    halte(banc, "B4a", 1);
    truquer(banc, 0);
    for (let i = 0; i < A.cueillette.pommes - 1; i++) {
      choisir(banc, "j1", "cueillir");
      suivante(banc);
    }
    expect(banc.partie.s.etape).not.toBe("attraction");
    expect(j(banc, "j1").pieces).toBe((A.cueillette.pommes - 1) * A.cueillette.par_pomme);
  });

  it("le Capitaine passe : le panier est gardé ; « passer » aussi", () => {
    for (const passer of [true, false]) {
      const banc = bancPotager();
      installer(banc, { j1: { pieces: 0 } });
      halte(banc, "B4a", 1);
      truquer(banc, 0);
      choisir(banc, "j1", "cueillir");
      suivante(banc);
      if (passer) choisir(banc, "j1", "passer");
      avancerJusquaTour(banc, "j2");
      expect(mouvements(banc, "j1")).toEqual([`${A.cueillette.par_pomme} Cueillette`]);
    }
  });

  it("aucun délai : il réfléchit dix minutes avant chaque pomme, la Cueillette l’attend", () => {
    const banc = bancPotager();
    installer(banc, { j1: { pieces: 0 } });
    halte(banc, "B4a", 1);
    truquer(banc, 0);
    let cueillies = 0;
    while (banc.partie.s.etape === "attraction") {
      if (attractionOuverte(banc.partie, j(banc, "j1"))) {
        banc.horloge.avancer(10 * 60_000);
        expect(banc.partie.etatPublic()).toMatchObject({ phaseFinA: null, attente: { joueurs: ["j1"] } });
        choisir(banc, "j1", "cueillir");
        cueillies += 1;
      }
      banc.horloge.avancer(50);
    }
    expect(cueillies).toBe(A.cueillette.pommes - 1);
  });

  it("la véreuse sort une fois sur six à la première pomme, une sur deux à la cinquième (tirage du jeu)", () => {
    let perdues = 0;
    const essais = 600;
    for (let graine = 1; graine <= essais; graine++) {
      const banc = bancGraine(graine);
      choisir(banc, "j1", "cueillir");
      if (banc.partie.s.attraction?.panier === 0) perdues += 1;
    }
    expect(perdues / essais).toBeGreaterThan(0.12);
    expect(perdues / essais).toBeLessThan(0.21);
  });

  const commun = ((): Banc => {
    const banc = bancPotager();
    halte(banc, "B4a", 1);
    return banc;
  })();
  /** La même halte, avec un autre tirage. */
  function bancGraine(graine: number): Banc {
    const s = commun.partie.s;
    commun.partie.annulerMinuteurs();
    s.phase = "tour_joueur";
    s.etape = "attraction";
    s.attraction = { id: "cueillette", ouverte: true, encore: false, options: [] };
    commun.partie.rng.poserEtat(graine * 7919);
    return commun;
  }
});
