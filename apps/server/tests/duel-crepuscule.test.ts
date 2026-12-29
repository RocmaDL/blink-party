// Le duel de dés, le Crépuscule, et la reprise d’une partie enregistrée avant ces règles.
import { dureeMs, type IdJoueur } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { premierTourDuSoir } from "../src/moteur/crepuscule-moteur.js";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { diagnostiquer, mettreEnPause, preparerPassage, reprendre } from "../src/moteur/secours.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaPhase, avancerJusquaTour, bancPotager, evenementsDe, installer, lancerDeImpose, passerLesEndormis, sansAttractions, type Banc } from "./aides.js";

const A = REGLAGES.attractions;
const MISE = A.duel.mise;
const j = (banc: Banc, id: IdJoueur) => banc.partie.joueur(id);
const action = (banc: Banc, id: IdJoueur) => banc.partie.etatPrive(id)?.actionAttendue;

/** Impose les dés du duel, dans l’ordre où ils sont lancés. */
function des(banc: Banc, ...valeurs: number[]): void {
  const rng = banc.partie.rng;
  const origine = rng.entier.bind(rng);
  rng.entier = (min: number, max: number) => (banc.partie.s.etape === "duel" && valeurs.length > 0 ? (valeurs.shift() as number) : origine(min, max));
}

/** j1 finit son lancer sur la case Cadeau P24 (aucun effet sur sa bourse), où attend j2. */
function duel(banc: Banc, bourses: { j1: number; j2: number }): void {
  installer(banc, { j1: { position: "P23", pieces: bourses.j1 }, j2: { position: "P24", pieces: bourses.j2 } });
  lancerDeImpose(banc, 1);
  avancerJusquaEtape(banc, "duel", "j1");
}
const ouvrir = (banc: Banc): void => avancerJusqua(banc, () => banc.partie.s.duel?.ouvert === true, 60_000, 50);
const lancer = (banc: Banc, id: IdJoueur): void => banc.partie.agir(id, { type: "lancer_de" });

describe("le duel de dés", () => {
  it("finir sur une case occupée défie l’occupant ; les deux lancent, le plus petit dé paie", () => {
    const banc = bancPotager();
    duel(banc, { j1: 10, j2: 20 });
    expect(evenementsDe(banc, "duel")).toEqual([expect.objectContaining({ attaquantId: "j1", defenseurId: "j2", caseId: "P24", mise: MISE })]);
    expect(action(banc, "j1")?.type).toBe("attente"); // l’annonce d’abord, à la télé
    expect(() => lancer(banc, "j1")).toThrow(/pas encore/);
    ouvrir(banc);
    expect(action(banc, "j1")).toEqual({ type: "duel", adversaireId: "j2", mise: MISE, deJaLance: false });
    expect(action(banc, "j2")).toEqual({ type: "duel", adversaireId: "j1", mise: MISE, deJaLance: false });
    expect(action(banc, "j3")?.type).toBe("attente");
    des(banc, 5, 2);
    lancer(banc, "j2"); // dans n’importe quel ordre
    expect(action(banc, "j2")).toMatchObject({ type: "duel", deJaLance: true });
    expect(() => lancer(banc, "j2")).toThrow(/déjà lancé/);
    expect(() => lancer(banc, "j3")).toThrow();
    expect(banc.partie.etatPublic().duel).toMatchObject({ attaquantId: "j1", defenseurId: "j2", valeurs: { j2: 5 } });
    lancer(banc, "j1");
    expect(evenementsDe(banc, "duel_resultat")).toEqual([expect.objectContaining({ valeurs: { j2: 5, j1: 2 }, gagnantId: "j2", montant: MISE })]);
    expect([j(banc, "j1").pieces, j(banc, "j2").pieces]).toEqual([10 - MISE, 20 + MISE]);
    expect(banc.partie.s.citerne).toBe(A.citerne.depart);
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.etatPublic().duel).toBeNull();
  });

  it("égalité : rien ; le perdant pauvre donne ce qu’il a", () => {
    const banc = bancPotager();
    duel(banc, { j1: 10, j2: 20 });
    ouvrir(banc);
    des(banc, 4, 4);
    lancer(banc, "j1");
    lancer(banc, "j2");
    expect(evenementsDe(banc, "duel_resultat")[0]).toMatchObject({ gagnantId: null, montant: 0 });
    expect([j(banc, "j1").pieces, j(banc, "j2").pieces]).toEqual([10, 20]);

    const pauvre = bancPotager();
    duel(pauvre, { j1: 2, j2: 20 });
    ouvrir(pauvre);
    des(pauvre, 1, 6);
    lancer(pauvre, "j1");
    lancer(pauvre, "j2");
    expect([j(pauvre, "j1").pieces, j(pauvre, "j2").pieces]).toEqual([0, 22]);
  });

  it("plusieurs occupants : le plus riche", () => {
    const banc = bancPotager();
    installer(banc, { j3: { position: "P24", pieces: 50 } });
    duel(banc, { j1: 10, j2: 20 });
    expect(banc.partie.s.duel?.defenseurId).toBe("j3");
  });

  it("sans réponse, on attend les deux ; le Capitaine lance leurs dés ; un absent, après 1,5 s", () => {
    const banc = bancPotager();
    duel(banc, { j1: 10, j2: 20 });
    ouvrir(banc);
    banc.horloge.avancer(10 * 60_000);
    expect(evenementsDe(banc, "duel_resultat")).toEqual([]);
    expect(banc.partie.etatPublic()).toMatchObject({ phaseFinA: null, attente: { joueurs: ["j1", "j2"] } });
    banc.partie.passerAttente(banc.capitaine);
    expect(evenementsDe(banc, "duel_resultat")).toHaveLength(1);

    const absent = bancPotager();
    duel(absent, { j1: 10, j2: 20 });
    absent.partie.deconnecter("j2");
    ouvrir(absent);
    const ouvert = absent.horloge.maintenant();
    avancerJusqua(absent, () => absent.partie.s.duel?.valeurs["j2"] !== undefined, 60_000, 50);
    expect(absent.horloge.maintenant() - ouvert).toBeLessThanOrEqual(dureeMs("auto_absent") + 50);
    expect(evenementsDe(absent, "duel_resultat")).toHaveLength(0); // j1, lui, a tout son temps
    lancer(absent, "j1");
    expect(evenementsDe(absent, "duel_resultat")).toHaveLength(1);
  });

  it("le défié qui décroche pendant le duel ne fait pas attendre l’autre", () => {
    const banc = bancPotager();
    duel(banc, { j1: 10, j2: 20 });
    ouvrir(banc);
    lancer(banc, "j1");
    banc.partie.deconnecter("j2");
    const debut = banc.horloge.maintenant();
    avancerJusqua(banc, () => evenementsDe(banc, "duel_resultat").length > 0, 60_000, 50);
    expect(banc.horloge.maintenant() - debut).toBeLessThanOrEqual(dureeMs("auto_absent") + 50);
  });

  it("le défié qui quitte est remplacé par un bot, qui lance son dé", () => {
    const banc = bancPotager({ humains: 4, partie: { botsActifs: true } });
    duel(banc, { j1: 10, j2: 20 });
    ouvrir(banc);
    lancer(banc, "j1");
    banc.partie.quitter("j2");
    const debut = banc.horloge.maintenant();
    avancerJusqua(banc, () => evenementsDe(banc, "duel_resultat").length > 0, 60_000, 50);
    expect(banc.horloge.maintenant() - debut).toBeLessThan(5000);
  });

  it("la pause garde les dés déjà lancés", () => {
    const banc = bancPotager();
    duel(banc, { j1: 10, j2: 20 });
    ouvrir(banc);
    lancer(banc, "j1");
    const valeur = banc.partie.s.duel?.valeurs["j1"];
    mettreEnPause(banc.partie, null);
    banc.horloge.avancer(300_000);
    expect(evenementsDe(banc, "duel_resultat")).toHaveLength(0);
    reprendre(banc.partie);
    lancer(banc, "j2");
    expect(evenementsDe(banc, "duel_resultat")[0]?.valeurs["j1"]).toBe(valeur);
  });

  it("l’outil de secours dit ce qu’il attend, et peut lancer les dés", () => {
    const banc = bancPotager();
    duel(banc, { j1: 10, j2: 20 });
    ouvrir(banc);
    expect(diagnostiquer(banc.partie)).toMatchObject({ attend: "Les dés du duel\u00a0: Joueur1 et Joueur2." });
    preparerPassage(banc.partie, "suite").appliquer();
    expect(evenementsDe(banc, "duel_resultat")).toHaveLength(1);
  });

  describe("pas de duel", () => {
    const sansDuel = (preparer: (banc: Banc) => void, options: Parameters<typeof bancPotager>[0] = {}): void => {
      const banc = bancPotager(options);
      preparer(banc);
      avancerJusquaTour(banc, "j2");
      expect(evenementsDe(banc, "duel")).toEqual([]);
    };

    it("si les deux n’ont aucune pièce", () =>
      sansDuel((banc) => {
        installer(banc, { j1: { position: "P06", pieces: 0 }, j2: { position: "P07", pieces: 0 } });
        lancerDeImpose(banc, 1);
      }));

    it("en passant seulement", () =>
      sansDuel((banc) => {
        installer(banc, { j1: { position: "P04", pieces: 9 }, j2: { position: "P05", pieces: 9 } });
        lancerDeImpose(banc, 2);
      }));

    it("contre un joueur en veille", () =>
      sansDuel((banc) => {
        installer(banc, { j1: { position: "P06", pieces: 9 }, j2: { position: "P11" }, j3: { position: "P07", pieces: 9 } });
        const estVeille = banc.partie.estVeille.bind(banc.partie);
        banc.partie.estVeille = (x) => x.id === "j3" || estVeille(x);
        lancerDeImpose(banc, 1);
      }));

    it("attractions coupées", () =>
      sansDuel(
        (banc) => {
          installer(banc, { j1: { position: "P06", pieces: 9 }, j2: { position: "P07", pieces: 9 } });
          lancerDeImpose(banc, 1);
        },
        { partie: { reglages: sansAttractions() } },
      ));

    it("après un saut vers le Blink, un recul ou un retour au départ", () => {
      for (const id of ["teleport_blink", "recul", "retour_depart"]) {
        const r = structuredClone(REGLAGES);
        r.evenements.actif = false;
        r.evolution.actif = false;
        r.chaos = r.chaos.filter((c) => c.id === id);
        expect(r.chaos, id).toHaveLength(1);
        const banc = bancPotager({ partie: { reglages: r } });
        installer(banc, { j1: { position: "P14", pieces: 9 }, j2: { pieces: 9 } });
        lancerDeImpose(banc, 1); // P15, case Chaos
        let forcee: string | null = null;
        avancerJusqua(banc, () => {
          const evt = evenementsDe(banc, "deplacement").find((e) => e.joueurId === "j1");
          if (evt && forcee === null) {
            forcee = evt.chemin.at(-1) ?? null;
            installer(banc, { j2: { position: forcee as string } });
          }
          return banc.partie.s.joueurActifId === "j2";
        }, 120_000, 50);
        expect(forcee, id).not.toBeNull();
        expect(evenementsDe(banc, "duel"), id).toEqual([]);
      }
    });
  });
});

describe("le Crépuscule", () => {
  /** Avance au premier tour du soir, au choix de j1. */
  function auSoir(options: Parameters<typeof bancPotager>[0] = {}): Banc {
    const banc = bancPotager(options);
    const soir = premierTourDuSoir(banc.partie);
    avancerJusqua(banc, () => banc.partie.s.tour === soir - 1 && banc.partie.s.phase === "tour_joueur", 6 * 3600_000);
    expect(banc.partie.etatPublic().plateau.crepuscule).toBe(false);
    banc.rec.evenements.length = 0;
    avancerJusqua(banc, () => banc.partie.s.tour === soir);
    avancerJusquaTour(banc, "j1");
    return banc;
  }

  it("commence avec la dernière nouveauté du plateau : les deux derniers tours, le dernier dans une partie de six", () => {
    const banc = bancPotager();
    for (const [total, premier] of [[6, 6], [7, 6], [8, 7], [9, 8], [10, 9], [12, 11]] as const) {
      banc.partie.s.toursTotal = total;
      expect(premierTourDuSoir(banc.partie)).toBe(premier);
    }
  });

  it("s’annonce une fois, puis tout compte double : bleue, rouge, péage, duel", () => {
    const banc = auSoir();
    const p = banc.partie;
    expect(evenementsDe(banc, "crepuscule")).toEqual([expect.objectContaining({ toursRestants: p.s.toursTotal - p.s.tour + 1 })]);
    expect(p.etatPublic().plateau).toMatchObject({ crepuscule: true, peage: 2 * A.pousses.peage });
    p.s.caseBlink = "P20";
    p.s.pousses = [{ caseId: "P11", joueurId: "j3" }];
    banc.rec.evenements.length = 0;
    installer(banc, { j1: { position: "P10", pieces: 50, blinks: 4 }, j2: { position: "P12", pieces: 50, blinks: 4 }, j3: { position: "P15", pieces: 0, blinks: 4 } });
    lancerDeImpose(banc, 2); // P11 : péage ; P12 : bleue, puis duel contre j2
    ouvrir(banc);
    expect(j(banc, "j3").pieces).toBe(2 * A.pousses.peage);
    expect(j(banc, "j1").pieces).toBe(50 - 2 * A.pousses.peage + 2 * REGLAGES.cases.bleue);
    expect(p.s.duel?.mise).toBe(2 * MISE);
    avancerJusquaTour(banc, "j2");
    installer(banc, { j2: { position: "P05", pieces: 50 } });
    lancerDeImpose(banc, 1); // P06 : rouge
    avancerJusqua(banc, () => evenementsDe(banc, "pieces").some((e) => e.joueurId === "j2" && e.raison === "case rouge"), 60_000, 50);
    expect(j(banc, "j2").pieces).toBe(50 - 2 * REGLAGES.cases.rouge);
    avancerJusqua(banc, () => p.s.phase === "podium" || (p.s.tour > premierTourDuSoir(p) && p.s.phase === "tour_joueur"));
    expect(evenementsDe(banc, "crepuscule")).toEqual([]); // vidé plus haut : pas de seconde annonce
  });

  it("attractions coupées : ni annonce, ni double", () => {
    const banc = bancPotager({ partie: { reglages: sansAttractions() } });
    avancerJusquaPhase(banc, "podium");
    expect(evenementsDe(banc, "crepuscule")).toEqual([]);
    expect(evenementsDe(banc, "tournesol")).toEqual([]);
  });
});

describe("reprise après un redémarrage", () => {
  const restaurer = (etat: EtatMoteur): { p: Partie; h: HorlogeSimulee } => {
    const h = new HorlogeSimulee();
    return { p: Partie.restaurer({ code: "ABCD", horloge: h }, JSON.parse(JSON.stringify(etat)) as EtatMoteur), h };
  };

  it("garde le côté payé, la Citerne et les Pousses", () => {
    const banc = bancPotager();
    installer(banc, { j1: { position: "CS2", pieces: 20 } });
    banc.partie.s.pousses = [{ caseId: "P11", joueurId: "j3" }];
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    banc.partie.agir("j1", { type: "choisir_route", direction: "CO1" });
    avancerJusquaTour(banc, "j2");
    const { p } = restaurer(banc.partie.instantaneArret());
    expect(p.s).toMatchObject({ tournesol: "ouest", citerne: A.citerne.depart + A.tournesol.prix, pousses: [{ caseId: "P11", joueurId: "j3" }] });
  });

  it("en plein duel : le tour de l’attaquant recommence, la partie va jusqu’au bout", () => {
    const banc = bancPotager();
    duel(banc, { j1: 10, j2: 20 });
    ouvrir(banc);
    lancer(banc, "j2");
    const { p, h } = restaurer(banc.partie.instantaneArret());
    expect(p.s.duel).toBeNull();
    expect(p.s.joueurActifId).toBe("j1");
    p.rejoindre("appareil-1");
    for (let i = 0; i < 100_000 && p.s.phase !== "podium"; i++) {
      h.avancer(1000);
      passerLesEndormis(p); // j1 est revenu, mais il ne joue pas
    }
    expect(p.s.phase).toBe("podium");
  });

  it("une partie d’avant la Clairière reprend avec un plateau neuf", () => {
    const banc = bancPotager();
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    for (const cle of ["tournesol", "citerne", "pousses", "attraction", "duel"]) delete (etat as unknown as Record<string, unknown>)[cle];
    for (const x of etat.joueurs) delete (x.tour as unknown as Record<string, unknown>)["attractions"];
    const { p } = restaurer(etat);
    expect(p.s).toMatchObject({ tournesol: "est", citerne: A.citerne.depart, pousses: [], attraction: null, duel: null });
    expect(p.joueur("j1").tour.attractions).toEqual([]);
  });

  it("une Pousse dont la case n’existe plus, ou n’est plus bleue ni rouge, disparaît", () => {
    const banc = bancPotager();
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    etat.pousses = [{ caseId: "Z9", joueurId: "j1" }, { caseId: "P07", joueurId: "j1" }, { caseId: "P05", joueurId: "j2" }];
    expect(restaurer(etat).p.s.pousses).toEqual([{ caseId: "P05", joueurId: "j2" }]);
  });
});
