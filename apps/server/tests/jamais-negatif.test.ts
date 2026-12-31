// « Jamais de négatif » : aucun chemin du moteur ne fait passer une bourse ou un compteur de Blinks sous 0.
// 1. Chaque effet qui retire quelque chose, subi par un joueur sans le sou. 2. Des parties entières de bots, où chaque
// écriture de `pieces` et de `blinks` est contrôlée à l’instant où elle a lieu (pas seulement en fin de tour).
import { describe, expect, it } from "vitest";
import { PLATEAU_POTAGER_SATURNE, tourNouveaute, type EtatPublic, type IdCase } from "@blink/shared";
import { REGISTRE_CASES } from "../src/cases/index.js";
import { REGISTRE_CHAOS, declencherChaos } from "../src/cases/chaos/index.js";
import { acheterBlink, prixBlinkJoueur } from "../src/moteur/blink-moteur.js";
import type { EcouteurPartie } from "../src/moteur/partie.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { payerPeage } from "../src/moteur/pousses-moteur.js";
import { REGLAGES, type Reglages } from "../src/moteur/reglages.js";
import { resoudreCaseJoueur } from "../src/moteur/resolution-moteur.js";
import type { JoueurEtat } from "../src/moteur/types.js";
import { REGISTRE_OBJETS } from "../src/objets/index.js";
import { avancerJusquaEtape, banc3, creerBanc, installer, lancerDeImpose, sansAttractions, type Banc } from "./aides.js";

/** Réglages où tout ce qui prend des pièces en prend bien plus que n’en a un joueur. */
function reglagesHostiles(): Reglages {
  const r = structuredClone(REGLAGES);
  r.evolution.actif = false; // tout est ouvert dès le premier tour : plus de tours où l’on perd quelque chose
  r.cases.rouge = 80;
  r.cases.vol_blink.immunite_tours = 0;
  r.objets["main_baladeuse"]!.vol = 80;
  r.objets["peau_de_banane"]!.perte = 80;
  const pertes: Record<string, Record<string, number>> = {
    braquage: { part: 3, max: 500, poids: 30 },
    impot: { part: 3, poids: 30 },
    troc_total: { poids: 20 },
    bombe: { pieces: 80, cases: 12, poids: 30 },
    blink_perdu: { poids: 30 },
    robin: { pieces: 90, poids: 30 },
  };
  for (const c of r.chaos) Object.assign(c, pertes[c.id] ?? {});
  // Événements du plateau : l’eau monte presque à chaque fois, et la promotion dépasse le prix du Blink.
  Object.assign(r.evenements, { blinks_max_pour_aide: 99 });
  Object.assign(r.evenements.liste["grand_arrosage"]!, { perte: 80, poids: 60 });
  Object.assign(r.evenements.liste["blink_brade"]!, { remise: 500, poids: 60 });
  // Attractions : péages, duels et vols de la Pie au-delà de toute bourse ; les prix, eux, restent ceux du jeu.
  r.attractions.pousses.peage = 80;
  r.attractions.duel.mise = 80;
  r.attractions.pie.vol = 80;
  return r;
}

/** Contrôle chaque écriture de `pieces` et `blinks` d’un joueur : entier, jamais sous 0. */
function surveiller(j: JoueurEtat, fautes: string[]): void {
  for (const cle of ["pieces", "blinks"] as const) {
    let valeur = j[cle];
    const controler = (v: number) => {
      if (!Number.isInteger(v) || v < 0) fautes.push(`${j.id}.${cle} = ${v}`);
    };
    controler(valeur);
    Object.defineProperty(j, cle, {
      enumerable: true,
      configurable: true,
      get: () => valeur,
      set: (v: number) => {
        controler(v);
        valeur = v;
      },
    });
  }
}

function bourses(banc: Banc): number[] {
  return banc.partie.s.joueurs.flatMap((j) => [j.pieces, j.blinks]);
}

describe("chaque retrait s’arrête à 0", () => {
  const pauvretes: [number, number, number][] = [[0, 0, 0], [1, 0, 2], [0, 3, 1], [2, 1, 0]];

  /** Applique `effet` à toutes les pauvretés et vérifie que rien ne passe sous 0. */
  function verifier(effet: (banc: Banc) => void, reglages = reglagesHostiles()): void {
    for (const pieces of pauvretes) {
      const banc = banc3({ partie: { reglages } });
      const fautes: string[] = [];
      installer(banc, { j1: { pieces: pieces[0] }, j2: { pieces: pieces[1] }, j3: { pieces: pieces[2] } });
      for (const j of banc.partie.s.joueurs) surveiller(j, fautes);
      effet(banc);
      expect(fautes).toEqual([]);
    }
  }

  it("case Rouge", () => {
    verifier(({ partie }) => REGISTRE_CASES.get("rouge")!.resoudre({ api: partie.api, joueur: partie.joueur("j1"), caseId: "A2" as IdCase }));
  });

  it.each([...REGISTRE_CHAOS.keys()])("Chaos : %s", (id) => {
    verifier(({ partie }) => {
      const params = partie.reglages.chaos.find((c) => c.id === id)!;
      const module = REGISTRE_CHAOS.get(id)!;
      for (let i = 0; i < 12; i++) {
        for (const joueur of partie.s.joueurs) {
          const ctx = { api: partie.api, joueur, params };
          if (module.possible?.(ctx) !== false) declencherChaos(module, ctx);
        }
      }
    });
  });

  it("Main baladeuse", () => {
    verifier(({ partie }) => {
      const contexte = { api: partie.api, utilisateur: partie.joueur("j1"), cible: partie.joueur("j2"), valeur: null };
      for (let i = 0; i < 3; i++) REGISTRE_OBJETS.get("main_baladeuse")!.appliquer(contexte);
    });
  });

  it("Peau de banane", () => {
    verifier(({ partie }) => {
      const j = partie.joueur("j1");
      j.position = "A3";
      j.tour.adeplace = true;
      partie.s.pieges.push({ caseId: "A3", poseurId: "j2", jusquAuTour: 9 });
      resoudreCaseJoueur(partie, j);
    });
  });

  it("péage d’une Pousse, deux fois de suite", () => {
    verifier(({ partie }) => {
      partie.s.pousses = [{ caseId: "A3", joueurId: "j2" }];
      for (let i = 0; i < 2; i++) for (const j of partie.s.joueurs) payerPeage(partie, j, "A3");
      expect(partie.joueur("j1").pieces).toBe(0);
    });
  });

  it("dépense au-delà de la bourse (Tournesol, Serre, Lunette, Pie) : jamais sous 0", () => {
    verifier(({ partie }) => {
      partie.api.depenser("j1", 80, "essai");
      partie.api.payer("j2", 80, "essai");
      expect([partie.joueur("j1").pieces, partie.joueur("j2").pieces]).toEqual([0, 0]);
    });
  });

  it("Vol de Blink : rien à prendre à un joueur sans Blink", () => {
    verifier(({ partie }) => {
      for (let i = 0; i < 3; i++) for (const j of partie.s.joueurs) REGISTRE_CASES.get("vol_blink")!.resoudre({ api: partie.api, joueur: j, caseId: "A2" as IdCase });
      partie.api.transfererBlink("j2", "j1");
      expect(partie.joueur("j1").blinks).toBe(0);
    }, sansAttractions(reglagesHostiles()));
  });

  it("achat du Blink avec une pièce de moins que le prix : refusé, rien n’est débité", () => {
    for (const blinks of [0, 1, 2]) {
      const banc = banc3();
      const j1 = banc.partie.joueur("j1");
      j1.stats.blinksAchetes = blinks; // le prix monte avec les achats
      const pieces = prixBlinkJoueur(banc.partie, j1) - 1;
      installer(banc, { j1: { pieces, blinks } });
      acheterBlink(banc.partie, j1);
      expect(j1).toMatchObject({ pieces, blinks });
    }
  });

  it("montants aberrants (négatif, NaN) : ni perte, ni gain, ni vol", () => {
    for (const montant of [-5, Number.NaN]) {
      const banc = banc3();
      installer(banc, { j1: { pieces: 3 }, j2: { pieces: 3 } });
      const { api } = banc.partie;
      api.perdrePieces("j1", montant, "essai");
      api.gagnerPieces("j1", montant, "essai");
      api.transfererPieces("j1", "j2", montant, "essai");
      expect([banc.partie.joueur("j1").pieces, banc.partie.joueur("j2").pieces]).toEqual([3, 3]);
    }
  });

  it("Station : les demandes au-delà de la bourse sont refusées, même si elle fond avant le règlement", () => {
    const banc = banc3();
    const p = banc.partie;
    p.s.caseBlink = "A1";
    p.s.tour = tourNouveaute("boutique", p.s.toursTotal, p.graphe.plateau); // avant, la Station est fermée
    installer(banc, { j1: { position: "A2", pieces: 30 } });
    lancerDeImpose(banc, 6);
    avancerJusquaEtape(banc, "route", "j1");
    p.agir("j1", { type: "choisir_route", direction: "A4" });
    avancerJusquaEtape(banc, "halte", "j1");
    p.agir("j1", { type: "repondre_halte", entrer: true });
    avancerJusquaEtape(banc, "station", "j1");
    const fautes: string[] = [];
    surveiller(p.joueur("j1"), fautes);
    for (const { objet } of p.s.station!.offres) {
      try {
        p.agir("j1", { type: "station_acheter", objet });
      } catch {
        // refus attendu dès que la bourse ne suffit plus
      }
      if (p.s.etape !== "station") break;
    }
    if (p.s.etape === "station") {
      expect(p.joueur("j1").tour.stationDemandes.length).toBeGreaterThan(0);
      p.joueur("j1").pieces = 4;
      p.agir("j1", { type: "station_fermer" });
      expect(p.joueur("j1").pieces).toBe(4);
    }
    expect(fautes).toEqual([]);
  });
});

describe("parties entières de bots", () => {
  /** Joue une partie de `n` bots en `tours` tours ; `renforts` : un humain arrive en retard puis cède sa place. */
  function jouer(n: number, graine: number, tours: number, reglages: Reglages, renforts: boolean): { fautes: string[]; meilleur: number; achats: number; vus: Set<string> } {
    const fautes: string[] = [];
    const vus = new Set<string>();
    let achats = 0;
    const publies = (e: EtatPublic) => {
      for (const j of e.joueurs) if (j.pieces < 0 || j.blinks < 0) fautes.push(`état publié : ${j.id} ${j.pieces} pièces, ${j.blinks} Blinks`);
    };
    const ecouteur: EcouteurPartie = {
      etat: publies,
      prive: () => {},
      evenements: (l) => {
        achats += l.filter((e) => e.type === "blink_achete").length;
        for (const e of l) vus.add(e.type);
      },
      erreur: () => {},
      vueMiniJeu: () => {},
    };
    const banc = creerBanc({ bots: n - 1, graine, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages, ecouteur } });
    const p = banc.partie;
    p.lancer(banc.capitaine);
    p.quitter(banc.capitaine); // le Capitaine devient un bot : toute la table achète, vole et dépense
    p.s.toursTotal = tours;
    const suivis = new WeakSet<JoueurEtat>();
    const suivre = () => {
      for (const j of p.s.joueurs) {
        if (suivis.has(j)) continue;
        suivis.add(j);
        surveiller(j, fautes);
      }
    };
    suivre();
    let arrive = false;
    for (let pas = 0; p.s.phase !== "podium"; pas++) {
      if (pas > 20_000) throw new Error(`Partie bloquée (phase ${p.s.phase}, tour ${p.s.tour}).`);
      if (renforts && !arrive && p.s.tour === 2 && p.s.joueurs.length < 8) {
        const r = p.rejoindre("appareil-retard");
        const j = p.joueur(r.joueurId as string);
        p.definirProfil(j.id, { pseudo: "Retard", astre: j.astre, couleur: j.couleur });
        p.quitter(j.id);
        arrive = true;
      }
      banc.horloge.avancer(2000);
      suivre();
    }
    for (const c of p.s.fin!.classement) if (c.pieces < 0 || c.blinks < 0) fautes.push(`classement : ${c.joueurId}`);
    if (bourses(banc).some((v) => v < 0)) fautes.push("bourse finale négative");
    // Les Blinks filants passent au-dessus du plafond de la partie : on compte sans eux.
    const filants = (id: string): number => p.s.fin!.blinksFilants.filter((b) => b.gagnants[0] === id).length;
    return { fautes, meilleur: Math.max(...p.s.fin!.classement.map((c) => c.blinks - filants(c.joueurId))), achats, vus };
  }

  it.each([3, 4, 6, 8])("réglages du jeu, %i joueurs, 8 tours : jamais sous 0, jamais plus de 4 Blinks avant les Blinks filants", (n) => {
    let achats = 0;
    for (let graine = 1; graine <= 10; graine++) {
      const r = jouer(n, 100 * n + graine, 8, REGLAGES, false);
      expect(r.fautes).toEqual([]);
      expect(r.meilleur).toBeLessThanOrEqual(4);
      achats += r.achats;
    }
    expect(achats).toBeGreaterThan(10); // les parties testées achètent bien des Blinks
  }, 60_000);

  it.each([3, 4, 6, 8])("réglages hostiles, %i joueurs, arrivée en retard : jamais sous 0", (n) => {
    const vus = new Set<string>();
    for (let graine = 1; graine <= 5; graine++) {
      const r = jouer(n, 900 * n + graine, 8, reglagesHostiles(), true);
      expect(r.fautes).toEqual([]);
      for (const type of r.vus) vus.add(type);
    }
    // Ces parties passent bien par les pertes nouvelles, sinon elles ne prouvent rien.
    for (const type of ["peage", "duel_resultat", "pie", "citerne_videe"]) expect([...vus]).toContain(type);
  }, 60_000);
});
