// Les questions posées à un pion en chemin (docs/superpowers/specs/2026-12-28-retours-soiree.md, §3, §4 et §7) : acheter ou
// laisser le Blink, entrer ou passer devant une Station et une attraction, et l’objet regardé à la Station.
import type { IdJoueur, LieuHalte } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { parserAction } from "../src/moteur/actions.js";
import { attractionOuverte } from "../src/moteur/attraction-moteur.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, bancPotager, entrerALaHalte, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

const j = (banc: Banc, id: IdJoueur) => banc.partie.joueur(id);
const action = (banc: Banc, id: IdJoueur) => banc.partie.etatPrive(id)?.actionAttendue;
const repondre = (banc: Banc, entrer: boolean): void => banc.partie.agir("j1", { type: "repondre_halte", entrer });
const blink = (banc: Banc, acheter: boolean): void => banc.partie.agir("j1", { type: "repondre_blink", acheter });

/** j1 part de `depart` et avance de `de` cases, jusqu’à la question de la halte. */
function devant(depart: string, de: number, pieces = 60, options?: Parameters<typeof bancPotager>[0]): Banc {
  const banc = bancPotager(options);
  installer(banc, { j1: { position: depart, pieces }, j2: { pieces: 9 } });
  lancerDeImpose(banc, de);
  avancerJusqua(banc, () => {
    if (banc.partie.s.etape === "route" && j(banc, "j1").tour.routes.length > 0) banc.partie.agir("j1", { type: "choisir_route", direction: "B1a" });
    return banc.partie.s.etape === "halte";
  }, 60_000, 50);
  return banc;
}

const LIEUX: [LieuHalte, string, string, string][] = [
  ["boutique", "P06", "P07", "La boutique"],
  ["serre", "P02", "B1a", "La Serre"],
  ["lunette", "B2b", "B2c", "La Lunette"],
  ["pie", "B3b", "B3c", "La Pie"],
  ["cueillette", "B4a", "B4b", "La Cueillette"],
];

describe("la halte", () => {
  it.each(LIEUX)("%s : la question passe avant toute animation, et le téléphone sait où il est", (lieu, depart, _caseId, nom) => {
    const banc = devant(depart, 1);
    const p = banc.partie;
    const position = j(banc, "j1").position!;
    expect(action(banc, "j1")).toEqual({ type: "halte", lieu, nom, description: expect.stringMatching(/\S/), enPassant: false });
    expect(action(banc, "j2")?.type).toBe("attente");
    const publique = p.etatPublic();
    expect(publique).toMatchObject({ etape: "halte", phaseFinA: null, attente: { joueurs: ["j1"] } });
    expect(publique.halte).toMatchObject({ joueurId: "j1", lieu, nom, caseId: position });
    expect(evenementsDe(banc, "attraction")).toEqual([]);
    expect(p.s.station?.ouverte ?? false).toBe(false);
  });

  it.each(LIEUX)("%s : « Passer » n’émet rien, n’attend pas la télé, et la question ne revient pas ce tour-ci", (lieu, depart) => {
    const banc = devant(depart, 1);
    const avant = banc.partie.s.compteurEvenements;
    const pieces = j(banc, "j1").pieces;
    repondre(banc, false);
    expect(banc.partie.s.etape).not.toBe("halte");
    expect(banc.partie.s.compteurEvenements, lieu).toBe(avant);
    const etapes = new Set<string>();
    avancerJusqua(banc, () => (etapes.add(banc.partie.s.etape ?? ""), banc.partie.s.joueurActifId === "j2"), 60_000, 50);
    for (const e of ["halte", "station", "attraction"]) expect(etapes.has(e), e).toBe(false);
    expect(j(banc, "j1").pieces).toBe(pieces);
  });

  it("en passant : « Passer » laisse finir les pas aussitôt", () => {
    const banc = devant("P06", 3);
    expect(action(banc, "j1")).toMatchObject({ enPassant: true });
    repondre(banc, false);
    expect(evenementsDe(banc, "pas").filter((e) => e.joueurId === "j1")).toHaveLength(3); // le reste de la course est parti
    avancerJusquaTour(banc, "j2");
    expect(j(banc, "j1").position).toBe("P09");
  });

  it("« Entrer » : la Station s’ouvre, l’attraction joue son arrivée puis pose sa question", () => {
    const station = devant("P06", 1);
    repondre(station, true);
    avancerJusqua(station, () => station.partie.s.station?.ouverte === true, 60_000, 50);
    expect(action(station, "j1")?.type).toBe("station");
    const serre = devant("P02", 1);
    repondre(serre, true);
    expect(evenementsDe(serre, "attraction")).toHaveLength(1);
    avancerJusqua(serre, () => attractionOuverte(serre.partie, j(serre, "j1")), 60_000, 50);
    expect(action(serre, "j1")?.type).toBe("attraction");
  });

  it("rien d’achetable, ou sac plein : aucune question", () => {
    for (const cas of [{ pieces: 0 }, { pieces: 60, inventaire: ["ancre", "ancre", "ancre"] }]) {
      const banc = bancPotager();
      installer(banc, { j1: { position: "P06", ...cas } });
      lancerDeImpose(banc, 3);
      const etapes = new Set<string>();
      avancerJusqua(banc, () => (etapes.add(banc.partie.s.etape ?? ""), banc.partie.s.joueurActifId === "j2"), 60_000, 50);
      expect(etapes.has("halte")).toBe(false);
    }
  });

  it("arrêté pile devant sans rien pouvoir y faire : le jeu le dit, sans question", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "P06", pieces: 0 } });
    lancerDeImpose(banc, 1);
    avancerJusquaTour(banc, "j2");
    expect(evenementsDe(banc, "message").map((e) => e.texte)).toContain("Rien à ta portée pour l’instant.");
  });

  it("le Chaos ne se refuse pas", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "P14", pieces: 30 }, j2: { pieces: 9 } });
    lancerDeImpose(banc, 1);
    const etapes = new Set<string>();
    avancerJusqua(banc, () => (etapes.add(banc.partie.s.etape ?? ""), evenementsDe(banc, "chaos").length > 0), 60_000, 50);
    expect(etapes.has("halte")).toBe(false);
    expect(j(banc, "j1").position).toBe("P15");
  });

  it("messages vérifiés ; une réponse hors de propos ou d’un autre joueur est refusée", () => {
    expect(parserAction({ type: "repondre_halte", entrer: true })).toEqual({ type: "repondre_halte", entrer: true });
    expect(() => parserAction({ type: "repondre_halte" })).toThrow();
    expect(() => parserAction({ type: "repondre_blink", acheter: "oui" })).toThrow();
    const banc = bancPotager();
    expect(() => repondre(banc, true)).toThrow(/rien à choisir/);
    expect(() => blink(banc, true)).toThrow(/rien à choisir/);
    const halte = devant("P06", 1);
    expect(() => halte.partie.agir("j2", { type: "repondre_halte", entrer: true })).toThrow(/pas ton tour/);
    expect(() => blink(halte, true)).toThrow(/rien à choisir/);
  });

  it("un joueur qui quitte à la halte : son bot répond, la table repart", () => {
    const banc = devant("P06", 1, 60, { humains: 4, partie: { botsActifs: true } });
    banc.partie.quitter("j1");
    avancerJusqua(banc, () => banc.partie.s.joueurActifId === "j2", 60_000);
  });
});

describe("la question du Blink", () => {
  /** Le Blink est en P05 ; j1 part de `depart`. */
  function versBlink(depart: string, de: number, pieces = 60): Banc {
    const banc = bancPotager();
    banc.partie.s.caseBlink = "P05";
    installer(banc, { j1: { position: depart, pieces }, j2: { pieces: 0 } });
    lancerDeImpose(banc, de);
    return banc;
  }
  const prix = REGLAGES.prix_blink_paliers[0]!;

  it("le téléphone reçoit le prix et ce qu’il restera, la télé sait qui réfléchit", () => {
    const banc = versBlink("P04", 3);
    avancerJusquaEtape(banc, "blink", "j1");
    expect(action(banc, "j1")).toEqual({ type: "blink", prix, pieces: 60, reste: 60 - prix });
    expect(banc.partie.etatPublic()).toMatchObject({ etape: "blink", blinkPropose: { joueurId: "j1", prix }, phaseFinA: null });
    expect(evenementsDe(banc, "blink_achete")).toEqual([]);
  });

  it("non : il garde ses pièces, le Blink reste, le pion finit ses pas sans autre question", () => {
    const banc = versBlink("P04", 3, 25);
    avancerJusquaEtape(banc, "blink", "j1");
    blink(banc, false);
    expect(banc.partie.etatPublic().blinkPropose ?? null).toBeNull();
    avancerJusquaTour(banc, "j2");
    expect(j(banc, "j1")).toMatchObject({ position: "P07", blinks: 0 });
    expect(banc.partie.s.caseBlink).toBe("P05");
    expect(evenementsDe(banc, "blink_achete")).toEqual([]);
  });

  it("non, avec une Pousse sur la même case : le péage se paie quand même, après", () => {
    const banc = versBlink("P04", 1);
    banc.partie.s.pousses = [{ caseId: "P05", joueurId: "j2" }];
    avancerJusquaEtape(banc, "blink", "j1");
    expect(j(banc, "j2").pieces).toBe(0);
    blink(banc, false);
    expect(j(banc, "j2").pieces).toBe(REGLAGES.attractions.pousses.peage);
  });

  it("démarrer dessus : une seule question, avant de bouger", () => {
    const banc = versBlink("P05", 2);
    avancerJusquaEtape(banc, "blink", "j1");
    expect(j(banc, "j1").position).toBe("P05");
    blink(banc, false);
    let questions = 0;
    avancerJusqua(banc, () => {
      if (banc.partie.s.blinkPropose) questions += 1;
      return banc.partie.s.joueurActifId === "j2";
    }, 120_000, 50);
    expect(questions).toBe(0);
  });

  it("pas assez de pièces, ou déjà quatre Blinks : aucune question", () => {
    for (const cas of [{ pieces: prix - 1 }, { pieces: 90, blinks: 4 }]) {
      const banc = versBlink("P04", 3);
      installer(banc, { j1: cas });
      const etapes = new Set<string>();
      avancerJusqua(banc, () => (etapes.add(banc.partie.s.etape ?? ""), banc.partie.s.joueurActifId === "j2"), 120_000, 50);
      expect(etapes.has("blink")).toBe(false);
    }
  });

  it("une correction du dépannage lui retire ses pièces pendant la question : l’achat est refusé, sans dette", () => {
    const banc = versBlink("P04", 1);
    avancerJusquaEtape(banc, "blink", "j1");
    installer(banc, { j1: { pieces: 3 } });
    expect(() => blink(banc, true)).toThrow(/plus de quoi/);
    blink(banc, false);
    expect(j(banc, "j1")).toMatchObject({ pieces: 3, blinks: 0 });
  });

  it("un bot qui peut le payer l’achète toujours", () => {
    for (let graine = 1; graine <= 10; graine++) {
      const banc = bancPotager({ graine, partie: { botsActifs: true } });
      banc.partie.s.caseBlink = "P05";
      installer(banc, { j1: { position: "P04", pieces: 60 } });
      lancerDeImpose(banc, 1);
      j(banc, "j1").estBot = true;
      avancerJusquaTour(banc, "j2");
      expect(j(banc, "j1").blinks).toBe(1);
    }
  });
});

describe("à la Station", () => {
  function station(): Banc {
    const banc = devant("P06", 1);
    entrerALaHalte(banc);
    avancerJusqua(banc, () => banc.partie.s.station?.ouverte === true, 60_000, 50);
    return banc;
  }
  const regarder = (banc: Banc, id: IdJoueur, objet: unknown): void => banc.partie.agir(id, { type: "station_regarder", objet } as Parameters<Banc["partie"]["agir"]>[1]);

  it("l’objet regardé sur le téléphone se voit à la télé, et s’efface à la fermeture", () => {
    const banc = station();
    const p = banc.partie;
    expect(p.etatPublic().station?.regarde ?? null).toBeNull();
    const [premier, second] = p.s.station!.offres.map((o) => o.objet);
    regarder(banc, "j1", premier);
    expect(banc.rec.etats.at(-1)?.station?.regarde).toBe(premier);
    regarder(banc, "j1", second);
    expect(p.etatPublic().station?.regarde).toBe(second);
    regarder(banc, "j1", null);
    expect(p.etatPublic().station?.regarde ?? null).toBeNull();
    regarder(banc, "j1", premier);
    p.agir("j1", { type: "station_fermer" });
    expect(p.s.station?.regarde ?? null).toBeNull();
  });

  it("seulement l’acheteur, et seulement un objet en vente ; regarder ne coûte rien et ne relance pas l’attente", () => {
    const banc = station();
    const p = banc.partie;
    const attente = p.etatPublic().attente;
    banc.horloge.avancer(5000);
    const pieces = j(banc, "j1").pieces;
    regarder(banc, "j1", p.s.station!.offres[0]!.objet);
    expect(p.etatPublic().attente).toEqual(attente);
    expect(j(banc, "j1").pieces).toBe(pieces);
    expect(() => regarder(banc, "j2", p.s.station!.offres[0]!.objet)).toThrow();
    expect(() => regarder(banc, "j1", "graine")).toThrow(/pas proposé/);
    expect(() => parserAction({ type: "station_regarder", objet: 12 })).toThrow();
  });
});
