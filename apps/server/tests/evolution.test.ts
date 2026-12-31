// Le plateau évolue (docs/superpowers/specs/2026-12-28-retours-soiree.md, §2) : ce que chaque palier ouvre, ce qu’une case
// fermée rapporte, l’annonce des nouveautés, et l’essai qui compte le plus : à chaque palier, un pion peut toujours avancer.
import { NOUVEAUTES, PLATEAU_POTAGER_SATURNE, dureeVoixMs, tourNouveaute, type IdNouveaute } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { crepusculeActif } from "../src/moteur/crepuscule-moteur.js";
import { adversaireDuel } from "../src/moteur/duel-moteur.js";
import { nouveautesAAnnoncer, typeCase } from "../src/moteur/evolution-moteur.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { objetsGratuits } from "../src/moteur/recompenses.js";
import { REGLAGES, type Reglages } from "../src/moteur/reglages.js";
import { calculerChoixRoute, listeNavettesOuvertes, sortiesPour } from "../src/moteur/route-moteur.js";
import { tirerOffre } from "../src/moteur/station-moteur.js";
import { terminerPresentation } from "../src/moteur/presentation-moteur.js";
import { avancerJusqua, avancerJusquaPhase, avancerJusquaTour, bancPotager, creerBanc, evenementsDe, installer, lancerDeImpose, sansEvenements, type Banc } from "./aides.js";

const TOTAL = 8;
/** Le vrai plateau, qui évolue, sans les événements ni les paris. */
const QUI_EVOLUE: Reglages = { ...sansEvenements(), evolution: { actif: true } };
/** Les nouveautés de ce plateau : `jardin` et `pie` sont à d’autres. */
const SIENNES = NOUVEAUTES.filter((id) => PLATEAU_POTAGER_SATURNE.ouverture[id] !== undefined);
const tourDe = (id: IdNouveaute): number => tourNouveaute(id, TOTAL, PLATEAU_POTAGER_SATURNE);

/** Partie de huit tours, au choix de j1, au tour voulu. */
function auTour(tour: number, reglages: Reglages = QUI_EVOLUE): Banc {
  const banc = bancPotager({ partie: { reglages } });
  Object.assign(banc.partie.s, { tour, toursTotal: TOTAL });
  return banc;
}

/** Le tour de j1 : `de` cases depuis `depart`, jusqu’au tour de j2. */
function jouer(banc: Banc, depart: string, de: number): void {
  installer(banc, { j1: { position: depart, pieces: 10 } });
  lancerDeImpose(banc, de);
  avancerJusquaTour(banc, "j2");
}

describe("paliers", () => {
  it("huit tours : rouges 2, paris et navettes 3, boutique 4, Chaos 5, attractions 6, nuit 7", () => {
    expect(SIENNES.map(tourDe)).toEqual([2, 3, 3, 4, 5, 6, 7]);
  });

  it("au premier tour, le plateau n’a que des cases bleues, des petites cases, le départ et la Citerne", () => {
    const { partie } = auTour(1);
    expect([...new Set(partie.graphe.ids.map((c) => typeCase(partie, c)))].sort()).toEqual(["bleue", "citerne", "depart", "petite"]);
  });

  it("au dernier palier, chaque case a repris son vrai visage", () => {
    const { partie } = auTour(tourDe("final"));
    for (const c of partie.graphe.ids) expect(typeCase(partie, c), c).toBe(partie.graphe.type(c));
  });

  it("réglage coupé : tout est ouvert dès le premier tour, et rien ne s’annonce", () => {
    const { partie } = auTour(1, sansEvenements());
    for (const c of partie.graphe.ids) expect(typeCase(partie, c), c).toBe(partie.graphe.type(c));
    expect(nouveautesAAnnoncer(partie)).toEqual([]);
    expect(partie.etatPublic().plateau.nouveautes).toBeUndefined();
  });

  it("au lobby, l’état public dit déjà que rien n’est ouvert ; réglage coupé, il n’en parle pas", () => {
    expect(creerBanc({ partie: { reglages: QUI_EVOLUE } }).partie.etatPublic().plateau.nouveautes).toEqual([]);
    expect(creerBanc().partie.etatPublic().plateau.nouveautes).toBeUndefined();
  });

  it("l’état public donne les nouveautés ouvertes, dans l’ordre", () => {
    expect(auTour(1).partie.etatPublic().plateau.nouveautes).toEqual([]);
    expect(auTour(4).partie.etatPublic().plateau.nouveautes).toEqual(["rouges", "paris", "navettes", "boutique"]);
    expect(auTour(8).partie.etatPublic().plateau.nouveautes).toEqual(SIENNES);
  });
});

describe("un pion peut toujours avancer", () => {
  it("à chaque tour, depuis chaque case, en avant comme à reculons, sans une pièce", () => {
    const { partie: p } = auTour(1);
    const j = p.joueur("j1");
    j.pieces = 0;
    for (let tour = 1; tour <= TOTAL; tour++) {
      p.s.tour = tour;
      for (const cote of ["est", "ouest"] as const) {
        p.s.tournesol = cote;
        for (const demiTour of [false, true]) {
          j.tour.modif.demiTour = demiTour;
          for (const c of p.graphe.ids) {
            j.position = c;
            const ou = `tour ${tour}, ${c}, ${cote}${demiTour ? ", demi-tour" : ""}`;
            expect(sortiesPour(p, j).filter((s) => s.prix === undefined).length, ou).toBeGreaterThan(0);
            p.s.pasRestants = 6;
            expect(calculerChoixRoute(p, j).some((r) => r.prix === undefined && r.chemin.length === 6), ou).toBe(true);
          }
        }
      }
    }
  });

  it("en jeu : à chaque palier, un six joué depuis chaque case fait six pas", { timeout: 120_000 }, () => {
    for (const tour of [1, ...new Set(SIENNES.map(tourDe))]) {
      const cases = auTour(tour).partie.graphe.ids;
      for (const c of cases) {
        const banc = auTour(tour);
        installer(banc, { j1: { position: c, pieces: 0 } });
        lancerDeImpose(banc, 6);
        avancerJusqua(banc, () => ["case", "fin", "duel"].includes(banc.partie.s.etape ?? "") || banc.partie.s.joueurActifId !== "j1", 10 * 60_000);
        expect(evenementsDe(banc, "pas").filter((e) => e.joueurId === "j1"), `tour ${tour}, ${c}`).toHaveLength(6);
      }
    }
  });
});

describe("cases fermées", () => {
  it("une case fermée donne deux pièces, et ne compte pas comme case rouge", () => {
    const banc = auTour(1);
    jouer(banc, "P05", 1); // P06, rouge
    expect(banc.partie.graphe.type("P06")).toBe("rouge");
    expect(banc.partie.joueur("j1")).toMatchObject({ position: "P06", pieces: 10 + REGLAGES.cases.petite });
    expect(REGLAGES.cases.petite).toBe(2);
    expect(banc.partie.joueur("j1").stats.casesRouges).toBe(0);
    expect(evenementsDe(banc, "pieces")).toEqual([expect.objectContaining({ joueurId: "j1", delta: 2, raison: "petite case" })]);
  });

  it("au palier rouge, la même case prend des pièces", () => {
    const banc = auTour(tourDe("rouges"));
    jouer(banc, "P05", 1);
    expect(banc.partie.joueur("j1").pieces).toBe(10 - REGLAGES.cases.rouge);
  });

  it.each([
    ["boutique", "boutique"],
    ["cadeau", "boutique"],
    ["chaos", "chaos"],
    ["serre", "attractions"],
    ["lunette", "attractions"],
    ["cueillette", "attractions"],
    ["vol_blink", "attractions"],
  ] as const)("%s : une petite case jusqu’au palier « %s », sans halte ni effet", (type, palier) => {
    const banc = auTour(tourDe(palier) - 1);
    const { partie: p } = banc;
    const cible = p.graphe.ids.find((c) => p.graphe.type(c) === type)!;
    expect(typeCase(p, cible)).toBe("petite");
    const avant = p.graphe.ids.find((c) => c !== "D0" && p.graphe.suivantsOuverts(c, "avant", new Set()).includes(cible))!;
    installer(banc, { j1: { position: avant, pieces: 30 }, j2: { pieces: 9 } });
    lancerDeImpose(banc, 1);
    const etapes = new Set<string>();
    avancerJusqua(
      banc,
      () => {
        if (p.s.etape === "route" && p.joueur("j1").tour.routes.length > 0) p.agir("j1", { type: "choisir_route", direction: cible });
        etapes.add(p.s.etape ?? "");
        return p.s.joueurActifId === "j2";
      },
      600_000,
      50,
    );
    expect(p.joueur("j1")).toMatchObject({ position: cible, pieces: 32, inventaire: [] });
    for (const e of ["halte", "station", "attraction"]) expect(etapes.has(e), e).toBe(false);
    expect(evenementsDe(banc, "chaos")).toEqual([]);
    p.s.tour = tourDe(palier);
    expect(typeCase(p, cible)).toBe(type);
  });
});

describe("ce qui attend son palier", () => {
  it("aucune navette à quai avant la leur", () => {
    const { partie: p } = auTour(tourDe("navettes") - 1);
    p.joueur("j1").tour.modif.cleNavette = true;
    expect(listeNavettesOuvertes(p, p.joueur("j1"))).toEqual([]);
    expect(p.etatPublic().plateau.navettesOuvertes).toEqual([]);
    p.s.tour = tourDe("navettes");
    expect(listeNavettesOuvertes(p)).toHaveLength(REGLAGES.navettes_ouvertes);
  });

  it("le Tournesol tourne seul, et ne se paie pas avant les attractions", () => {
    const { partie: p } = auTour(tourDe("attractions") - 1);
    installer({ partie: p } as Banc, { j1: { position: "C0", pieces: 50 } });
    expect(sortiesPour(p, p.joueur("j1"))).toHaveLength(1);
    p.s.tour = tourDe("attractions");
    expect(sortiesPour(p, p.joueur("j1")).filter((s) => s.prix !== undefined)).toHaveLength(1);

    const banc = auTour(1);
    const cotes: (string | undefined)[] = [];
    avancerJusqua(banc, () => ((cotes[banc.partie.s.tour] = banc.partie.s.tournesol), banc.partie.s.tour === 4), undefined, 500);
    expect(new Set(cotes.slice(1, 4)).size).toBe(2);
  });

  it("pas de duel avant les attractions", () => {
    for (const [tour, duels] of [[tourDe("attractions") - 1, 0], [tourDe("attractions"), 1]] as const) {
      const banc = auTour(tour);
      installer(banc, { j1: { position: "P11", pieces: 9 }, j2: { position: "P12", pieces: 9 } });
      lancerDeImpose(banc, 1);
      avancerJusqua(banc, () => banc.partie.s.joueurActifId === "j2" || banc.partie.s.etape === "duel", 60_000, 50);
      expect(evenementsDe(banc, "duel"), `tour ${tour}`).toHaveLength(duels);
      if (duels === 0) expect(adversaireDuel(banc.partie, banc.partie.joueur("j1"))).toBeNull();
    }
  });

  it("la Station vend trois objets, puis les six, puis les neuf ; le Crépuscule commence au dernier palier", () => {
    const { partie: p } = auTour(1);
    const vendus = (tour: number): number => {
      p.s.tour = tour;
      return new Set(Array.from({ length: 60 }, () => tirerOffre(p)).flatMap((o) => o.map((x) => x.objet))).size;
    };
    expect([1, 3, 4, 5, 6, 7, 8].map(vendus)).toEqual([0, 0, 3, 6, 6, 9, 9]);
    expect([5, 6, 7, 8].map((t) => ((p.s.tour = t), crepusculeActif(p)))).toEqual([false, false, true, true]);
  });

  it("avant la boutique, le gagnant du mini-jeu ne choisit pas d’objet", () => {
    const { partie: p } = auTour(3);
    expect(objetsGratuits(p)).toEqual([]);
    p.s.tour = 4;
    expect(objetsGratuits(p).length).toBeGreaterThan(0);
    const banc = auTour(1);
    avancerJusquaPhase(banc, "recompenses");
    expect(banc.partie.s.recompenses?.propositions).toEqual([]);
    expect(banc.partie.etatPublic().attente).toBeNull();
    avancerJusqua(banc, () => banc.partie.s.tour === 2, 60_000);
  });
});

describe("l’annonce des nouveautés", () => {
  /** Joue jusqu’à l’annonce de ce tour, la télé pas encore passée à la suite. */
  function annonce(tour: number): Banc {
    const banc = auTour(tour - 1);
    avancerJusqua(banc, () => banc.partie.s.tour === tour && banc.partie.s.phase === "annonce_tour", undefined, 50);
    return banc;
  }

  it("une par nouveauté du tour : titre, phrase courte, cases, durée de la voix et 1,5 s", () => {
    for (const id of SIENNES.filter((n) => n !== "paris")) {
      const banc = annonce(tourDe(id));
      const e = evenementsDe(banc, "nouveaute").at(-1)!;
      expect(e.nouveaute).toBe(id);
      expect(e.titre.split(" ").length, id).toBeLessThanOrEqual(5);
      expect(e.texte.split(/\s+/).length, id).toBeLessThanOrEqual(14);
      expect(`${e.titre} ${e.texte}`, id).not.toMatch(/ [:;?!]|'/);
      expect(e.dureeMs, id).toBe((dureeVoixMs(`nouveaute.${id}`) ?? Number.NaN) + 1500);
      if (id === "final") expect(e.cases).toEqual([]);
      else expect(e.cases.length, id).toBeGreaterThan(0);
    }
  });

  it("deux nouveautés au même tour : deux annonces, et le tour les attend toutes les deux", () => {
    const paris: Reglages = { ...QUI_EVOLUE, paris: REGLAGES.paris };
    const banc = auTour(2, paris);
    avancerJusqua(banc, () => banc.partie.s.tour === 3 && banc.partie.s.phase === "annonce_tour", undefined, 50);
    const debut = banc.horloge.maintenant();
    const annonces = evenementsDe(banc, "nouveaute").filter((e) => e.tour === 3);
    expect(annonces.map((e) => e.nouveaute)).toEqual(["paris", "navettes"]);
    avancerJusqua(banc, () => banc.partie.s.phase === "tour_joueur", 120_000, 50);
    expect(banc.horloge.maintenant() - debut).toBeGreaterThanOrEqual(annonces.reduce((t, e) => t + e.dureeMs, 0) - 100);
  });

  it("la boutique ouvre : le film des objets passe après l’annonce, une seule fois", () => {
    const banc = annonce(tourDe("boutique"));
    expect(banc.partie.s.presentation ?? null).toBeNull();
    avancerJusqua(banc, () => (banc.partie.s.presentation ?? null) !== null, 60_000, 50);
    expect(banc.partie.etatPublic().presentation?.id).toBe("objets");
    expect(banc.partie.s.phase).toBe("annonce_tour");
    banc.partie.transaction(() => terminerPresentation(banc.partie));
    avancerJusquaTour(banc, "j1");
    const films = new Set<number>();
    avancerJusqua(banc, () => (banc.partie.s.presentation?.id === "objets" && films.add(banc.partie.s.tour), banc.partie.s.tour === 6), undefined, 250);
    expect([...films]).toEqual([]);
  });

  it("l’annonce vaut premier passage de l’astuce : il ne reste que le rappel", () => {
    const banc = auTour(tourDe("navettes") - 1);
    banc.partie.s.notionsVues = [];
    avancerJusqua(banc, () => banc.partie.s.tour === tourDe("navettes") && banc.partie.s.phase === "annonce_tour", undefined, 50);
    expect(banc.partie.s.notionsVues.filter((n) => n === "navette")).toHaveLength(1);
  });
});

describe("parties entières", () => {
  it("de 3 à 8 joueurs, avec les réglages du jeu : jamais bloquées, chaque nouveauté annoncée une fois", { timeout: 120_000 }, () => {
    for (let n = 3; n <= 8; n++) {
      const banc = creerBanc({ humains: 0, bots: n - 1, graine: 100 + n, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: REGLAGES } });
      banc.partie.lancer(banc.capitaine);
      avancerJusquaPhase(banc, "podium");
      expect(evenementsDe(banc, "nouveaute").map((e) => e.nouveaute), `${n} joueurs`).toEqual(SIENNES);
      expect(banc.partie.s.fin?.classement).toHaveLength(n);
    }
  });
});
