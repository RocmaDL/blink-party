// Deux règles de Rocma (22/12/2026) : le Blink se pose loin des joueurs ; la Station vend aussi à qui passe devant.
import type { IdCase } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { replacerBlink } from "../src/moteur/blink-moteur.js";
import type { Partie } from "../src/moteur/partie.js";
import { GRAPHE } from "../src/moteur/plateau.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, creerBanc, entrerALaHalte, evenementsDe, installer, jouerOrdrePassage, lancerDeImpose, type Banc } from "./aides.js";

/** Banc sur le plateau du jeu (le Potager) : c’est le tour de j1, à l’étape du dé. */
function potager(humains = 3): Banc {
  const banc = creerBanc({ humains, partie: { botsActifs: false, plateau: GRAPHE } });
  banc.partie.lancer(banc.capitaine);
  jouerOrdrePassage(banc);
  banc.partie.s.ordre = banc.partie.s.joueurs.map((j) => j.id);
  avancerJusquaEtape(banc, "choix", "j1");
  return banc;
}

function placer(partie: Partie, positions: IdCase[]): void {
  partie.s.joueurs.forEach((j, i) => (j.position = positions[i % positions.length] as IdCase));
}

describe("le Blink ne se pose jamais sur un joueur ni juste devant lui", () => {
  it("reste à cinq cases au moins devant tout le monde, sur 2 000 plateaux de 3 à 8 joueurs", () => {
    for (const n of [3, 6, 8]) {
      const { partie } = potager(n);
      const cases = [...partie.graphe.destinations(), "D0"];
      for (let i = 0; i < 700; i++) {
        placer(partie, partie.s.joueurs.map(() => partie.rng.choisir(cases)));
        const avant = partie.s.caseBlink;
        partie.s.blinkAchete = true;
        replacerBlink(partie, partie.s.joueurs[0]);
        const c = partie.s.caseBlink;
        expect(c).not.toBe(avant);
        expect(partie.graphe.type(c)).toBe("bleue");
        for (const j of partie.s.joueurs) expect(partie.graphe.distance(j.position as IdCase, c)).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it("l’acheteur compte aussi : il ne retrouve pas un Blink juste devant lui", () => {
    const { partie } = potager();
    placer(partie, ["P38"]);
    (partie.s.joueurs[0] as { position: IdCase }).position = "P10";
    partie.s.caseBlink = "P31";
    partie.s.blinkAchete = true;
    replacerBlink(partie, partie.s.joueurs[0]);
    expect(["P11", "P12"]).not.toContain(partie.s.caseBlink);
  });

  it("derrière un joueur, même tout près, il a le droit de se poser", () => {
    const { partie } = potager();
    placer(partie, ["P13"]);
    partie.s.caseBlink = "P31";
    partie.s.blinkAchete = true;
    const permises = partie.graphe.emplacementsBlink.filter((c) => c !== "P31" && partie.graphe.distance("P13", c) >= 5);
    expect(permises).toContain("P12");
    replacerBlink(partie);
    expect(permises).toContain(partie.s.caseBlink);
  });

  it("il va vers ceux qui ont le moins de Blinks, pas vers le milieu du groupe", () => {
    // Un joueur sans Blink seul dans son coin, trois autres bien servis à l’autre bout.
    for (const [seul, groupe] of [["P00", "P20"], ["P20", "P00"]] as const) {
      const { partie } = potager(4);
      placer(partie, [seul, groupe, groupe, groupe]);
      partie.s.joueurs.forEach((j, i) => (j.blinks = i === 0 ? 0 : 1));
      partie.s.caseBlink = "P31";
      partie.s.blinkAchete = true;
      replacerBlink(partie);
      const permises = partie.graphe.emplacementsBlink.filter((c) => c !== "P31" && [seul, groupe].every((p) => partie.graphe.distance(p, c) >= 5));
      const auPlusPres = Math.min(...permises.map((c) => partie.graphe.distance(seul, c)));
      expect(partie.graphe.distance(seul, partie.s.caseBlink)).toBe(auPlusPres);
    }
  });

  it("au départ, le premier Blink est assez loin de la place de départ", () => {
    const { partie } = potager();
    expect(partie.graphe.distance("D0", partie.s.caseBlink)).toBeGreaterThanOrEqual(5);
  });
});

describe("la Station vend aussi à qui passe devant", () => {
  /** Un joueur deux cases avant une Station, sur un bout de chemin sans embranchement ni Blink ; dé de `pas`. */
  function devantStation(options: { pieces: number; pas: number }): { banc: Banc; station: IdCase; chemin: IdCase[] } {
    const banc = potager();
    const { partie: p } = banc;
    const g = p.graphe;
    const toutes = new Set([1, 2, 3]);
    for (const depart of g.destinations()) {
      const suites = g.routes(depart, 6, "avant", toutes);
      const chemin = suites[0] as IdCase[];
      if (suites.length !== 1 || g.type(chemin[1] as IdCase) !== "boutique" || g.type(chemin[0] as IdCase) === "boutique") continue;
      p.s.caseBlink = g.emplacementsBlink.find((c) => c !== depart && !chemin.includes(c)) as IdCase;
      installer(banc, { j1: { position: depart, pieces: options.pieces } });
      lancerDeImpose(banc, options.pas);
      return { banc, station: chemin[1] as IdCase, chemin };
    }
    throw new Error("Aucune Station à deux cases d’un départ sans embranchement");
  }

  it("le pion fait halte, achète, puis finit ses pas", () => {
    const { banc, station, chemin } = devantStation({ pieces: 60, pas: 6 });
    const p = banc.partie;
    entrerALaHalte(banc);
    avancerJusqua(banc, () => p.s.station?.ouverte === true, 60_000);
    expect(p.s.etape).toBe("station");
    expect(p.joueur("j1").position).toBe(station);
    expect(p.s.pasRestants).toBe(4);
    const offre = p.etatPrive("j1")?.actionAttendue;
    if (offre?.type !== "station") throw new Error("la Station n’est pas proposée au téléphone");
    const achat = offre.offres.find((o) => o.achetable);
    p.agir("j1", { type: "station_acheter", objet: achat!.objet });
    p.agir("j1", { type: "station_fermer" });
    expect(p.joueur("j1").inventaire).toContain(achat!.objet);
    avancerJusquaTour(banc, "j2");
    const pas = evenementsDe(banc, "pas").filter((e) => e.joueurId === "j1");
    expect(pas.map((e) => e.vers)).toEqual(chemin);
    expect(pas.map((e) => e.restants)).toEqual([5, 4, 3, 2, 1, 0]);
  });

  it("une seule fenêtre par tour, même si d’autres Stations suivent", () => {
    const { banc } = devantStation({ pieces: 60, pas: 6 });
    const p = banc.partie;
    entrerALaHalte(banc);
    let ouvertures = 0;
    let ouverte = false;
    avancerJusqua(
      banc,
      () => {
        const o = p.s.station?.ouverte === true;
        if (o && !ouverte) ouvertures += 1;
        ouverte = o;
        return p.s.joueurActifId === "j2";
      },
      120_000,
      50,
    );
    expect(ouvertures).toBe(1);
  });

  it("sans de quoi acheter, le pion ne s’arrête pas en passant", () => {
    const { banc } = devantStation({ pieces: 0, pas: 6 });
    const etapes = new Set<string>();
    avancerJusqua(banc, () => (etapes.add(banc.partie.s.etape ?? ""), banc.partie.s.joueurActifId === "j2"), 120_000, 50);
    expect(etapes.has("station")).toBe(false);
    expect(etapes.has("halte")).toBe(false); // la question ne se pose pas non plus
  });

  it("sans réponse, la fenêtre reste ouverte ; le Capitaine la ferme et le pion repart", () => {
    const { banc, station } = devantStation({ pieces: 60, pas: 3 });
    const p = banc.partie;
    entrerALaHalte(banc);
    avancerJusqua(banc, () => p.s.station?.ouverte === true, 60_000);
    banc.horloge.avancer(10 * 60_000);
    expect(p.s.station?.ouverte).toBe(true);
    p.passerAttente(banc.capitaine);
    expect(p.s.station?.ouverte).not.toBe(true);
    avancerJusquaTour(banc, "j2");
    expect(p.joueur("j1").position).not.toBe(station);
  });

  it("un joueur absent passe sans s’arrêter", () => {
    const { banc } = devantStation({ pieces: 60, pas: 6 });
    banc.partie.deconnecter("j1");
    const etapes = new Set<string>();
    avancerJusqua(banc, () => (etapes.add(banc.partie.s.etape ?? ""), banc.partie.s.joueurActifId === "j2"), 120_000, 50);
    expect(etapes.has("station")).toBe(false);
    expect(etapes.has("halte")).toBe(false);
  });
});
