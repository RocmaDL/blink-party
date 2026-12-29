import { describe, expect, it } from "vitest";
import { REVELATION_GAGNANT_MS, entrerBonusFin } from "../src/moteur/fin-moteur.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { toursDeRappelFilants } from "../src/moteur/phases.js";
import { diagnostiquer } from "../src/moteur/secours.js";
import { entrerRecompenses } from "../src/moteur/recompenses.js";
import { acheterStation, fermerStation, offresPourJoueur } from "../src/moteur/station-moteur.js";
import { construireEtatPrive, construireEtatPublic } from "../src/moteur/vues.js";
import { avancerJusqua, avancerJusquaPhase, banc3, creerBanc, installer } from "./aides.js";

function partiePourFin() {
  const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
  banc.partie.s.tour = 1;
  banc.partie.s.phase = "bonus_fin";
  return banc;
}

function calculerFin(banc: ReturnType<typeof partiePourFin>) {
  banc.partie.transaction(() => entrerBonusFin(banc.partie));
  if (!banc.partie.s.fin) throw new Error("Le moteur n’a pas produit de résultat final.");
  return banc.partie.s.fin;
}

describe("classement final", () => {
  it("départage par Blinks, puis par pièces, sans tirage si les scores diffèrent", () => {
    const banc = partiePourFin();
    banc.partie.s.categoriesBlinksFilants = [];
    installer(banc, {
      j1: { blinks: 2, pieces: 99 },
      j2: { blinks: 3, pieces: 0 },
      j3: { blinks: 2, pieces: 100 },
    });

    const fin = calculerFin(banc);

    expect(fin.classement.map((j) => j.joueurId)).toEqual(["j2", "j3", "j1"]);
    expect(fin.tirage).toBe(false);
    expect(fin.classement.map((j) => j.rang)).toEqual([1, 2, 3]);
  });

  it("départage une égalité à trois par tirage et rend un classement complet sans ex æquo", () => {
    const banc = partiePourFin();
    banc.partie.s.categoriesBlinksFilants = [];
    installer(banc, {
      j1: { blinks: 2, pieces: 10 },
      j2: { blinks: 2, pieces: 10 },
      j3: { blinks: 2, pieces: 10 },
    });

    const fin = calculerFin(banc);
    const joueursClasses = fin.classement.map((j) => j.joueurId);

    expect(fin.tirage).toBe(true);
    expect(fin.classement).toHaveLength(3);
    expect(new Set(joueursClasses).size).toBe(3);
    expect(fin.classement.map((j) => j.rang)).toEqual([1, 2, 3]);

    banc.horloge.avancer(20_000);
    expect(banc.partie.s.phase).toBe("podium");
  });
});

describe("Blinks filants", () => {
  it("annonce les catégories au lobby, en tire deux à trois joueurs et applique le départage de catégorie au podium", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    const annonce = construireEtatPublic(banc.partie);
    expect(annonce.phase).toBe("lobby");
    expect(annonce.categoriesBlinksFilants).toHaveLength(12);
    banc.partie.s.tour = 1;
    banc.partie.s.phase = "bonus_fin";

    installer(banc, {
      j1: { blinks: 3, pieces: 40 },
      j2: { blinks: 2, pieces: 5 },
      j3: { blinks: 2, pieces: 20 },
    });
    banc.partie.joueur("j1").stats.objetsAchetes = 2;
    banc.partie.joueur("j3").stats.objetsAchetes = 2;
    banc.partie.s.categoriesBlinksFilants = ["collectionneur", "tirelire"];

    const fin = calculerFin(banc);
    const parCategorie = new Map(fin.blinksFilants.map((b) => [b.categorie, b]));

    expect(fin.blinksFilants).toHaveLength(2);
    expect(new Set(fin.blinksFilants.map((b) => b.categorie)).size).toBe(2);
    expect(fin.blinksFilants.every((b) => b.gagnants.length === 1)).toBe(true);
    expect(parCategorie.get("collectionneur")?.gagnants).toEqual(["j3"]);
    expect(parCategorie.get("tirelire")?.gagnants).toEqual(["j1"]);
    expect(parCategorie.get("collectionneur")?.top?.slice(0, 2).map((j) => j.joueurId)).toEqual(["j3", "j1"]);
    expect(fin.classement.map((j) => [j.joueurId, j.blinks])).toEqual([["j1", 4], ["j3", 3], ["j2", 2]]);

    banc.horloge.avancer(60_000);
    expect(banc.partie.s.phase).toBe("podium");
  });

  /** Fin de partie avec ces réserves de Blinks : chacun est premier d’une catégorie, sauf j1, premier de deux (dont « Tirelire »). */
  function finAvec(blinks: number[], categories: string[], graine = 1) {
    const banc = creerBanc({ humains: 3, graine, partie: { botsActifs: false } });
    banc.partie.s.tour = 1;
    banc.partie.s.phase = "bonus_fin";
    installer(banc, Object.fromEntries(blinks.map((b, i) => [`j${i + 1}`, { blinks: b, pieces: 40 - 10 * i }])));
    banc.partie.joueur("j1").stats.objetsAchetes = 5;
    banc.partie.joueur("j2").stats.objetsUtilises = 5;
    banc.partie.joueur("j3").stats.chaosVisites = 5;
    banc.partie.s.categoriesBlinksFilants = categories;
    const fin = calculerFin(banc);
    const phrases = banc.rec.evenements.flatMap((e) => (e.type === "message" ? [e.texte] : []));
    return { banc, fin, filants: fin.blinksFilants, gagnants: fin.blinksFilants.map((b) => b.gagnants[0]), phrases };
  }

  it("un joueur différent à chaque fois : celui qui a déjà un Blink filant laisse sa catégorie au suivant, et la phrase le dit", () => {
    const places = new Set<number>();
    for (let graine = 1; graine <= 20; graine++) {
      const { filants, gagnants, phrases } = finAvec([1, 0, 0], ["collectionneur", "tirelire", "gachette"], graine);
      expect(filants).toHaveLength(3);
      const k = filants.findIndex((b) => b.categorie === "tirelire");
      // « Belle collection » n’a que j1, « Touche-à-tout » que j2 ; « Tirelire » a marqué pour tout le monde : 40, 30 et 20 pièces.
      expect(filants[k]?.top?.map((t) => t.joueurId)).toEqual(["j1", "j2", "j3"]);
      const servis = gagnants.slice(0, k);
      const place = ["j1", "j2", "j3"].findIndex((id) => !servis.includes(id));
      places.add(place);
      expect(gagnants[k]).toBe(["j1", "j2", "j3"][place]);
      const attendue = [
        "Joueur1 gagne un Blink filant\u00a0: Tirelire.",
        "Joueur2, deuxième, gagne le Blink filant «\u00a0Tirelire\u00a0»\u00a0: Joueur1 en a déjà un.",
        "Joueur3, troisième, gagne le Blink filant «\u00a0Tirelire\u00a0»\u00a0: Joueur1 et Joueur2 en ont déjà un.",
      ];
      expect(phrases).toContain(attendue[place]);
    }
    expect([...places].sort()).toEqual([0, 1, 2]); // les trois cas ont été vus
  });

  it("personne d’autre n’a marqué dans la catégorie : le même joueur en reçoit deux", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    banc.partie.s.tour = 1;
    banc.partie.s.phase = "bonus_fin";
    Object.assign(banc.partie.joueur("j1").stats, { objetsAchetes: 5, piecesDepensees: 40 });
    banc.partie.s.categoriesBlinksFilants = ["collectionneur", "gros_depensier", "casse_cou"]; // « Casse-cou » : personne n’a marqué
    const fin = calculerFin(banc);
    expect(fin.blinksFilants.map((b) => b.gagnants)).toEqual([["j1"], ["j1"]]);
    expect(fin.classement[0]).toMatchObject({ joueurId: "j1", blinks: 2 });
    banc.horloge.avancer(60_000);
    expect(banc.partie.joueur("j1").blinks).toBe(2);
  });

  it("quatre Blinks n’empêchent pas un Blink filant : le plafond ne vaut que pendant la partie", () => {
    const { banc, gagnants, fin } = finAvec([4, 0, 0], ["collectionneur", "gachette", "casse_cou"]);
    expect([...gagnants].sort()).toEqual(["j1", "j2", "j3"]);
    expect(fin.classement[0]).toMatchObject({ joueurId: "j1", blinks: 5 });
    banc.horloge.avancer(60_000);
    expect(banc.partie.s.phase).toBe("podium");
    expect(diagnostiquer(banc.partie).alertes.join(" ")).not.toMatch(/Blinks/);
  });

  it("toujours trois Blinks filants, de 3 à 8 joueurs", () => {
    expect([3, 4, 5, 6, 7, 8].map((n) => REGLAGES.bonus_fin.categories_tirees[String(n)])).toEqual([3, 3, 3, 3, 3, 3]);
    for (const n of [3, 4, 8]) {
      for (let graine = 1; graine <= 5; graine++) {
        const banc = creerBanc({ bots: n - 1, graine: 100 * n + graine });
        banc.partie.lancer(banc.capitaine);
        banc.partie.quitter(banc.capitaine);
        avancerJusquaPhase(banc, "podium");
        expect(banc.partie.s.fin?.blinksFilants, `${n} joueurs, graine ${graine}`).toHaveLength(3);
      }
    }
  }, 120_000);
});

describe("Blinks filants : séquence de fin (lot P3)", () => {
  function preparer() {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    banc.partie.s.tour = 1;
    banc.partie.s.phase = "bonus_fin";
    installer(banc, { j1: { blinks: 3, pieces: 20 }, j2: { blinks: 1, pieces: 40 }, j3: { blinks: 2, pieces: 5 } });
    banc.partie.joueur("j1").stats.objetsAchetes = 2;
    banc.partie.joueur("j3").stats.objetsAchetes = 2;
    banc.partie.s.categoriesBlinksFilants = ["collectionneur", "tirelire"];
    return banc;
  }

  it("la phrase de règle part avec chaque catégorie, au lobby comme à la fin", () => {
    const banc = preparer();
    expect(construireEtatPublic(banc.partie).categoriesBlinksFilants.every((c) => typeof c.statistique === "string" && c.statistique.length > 0)).toBe(true);
    const fin = calculerFin(banc);
    expect(fin.blinksFilants.map((b) => b.statistique)).toEqual(expect.arrayContaining(["Objets achetés", "Pièces en poche à la fin"]));
  });

  it("le +1 Blink s’ajoute au compteur à la révélation du gagnant, pas avant ; le classement final le compte déjà", () => {
    const banc = preparer();
    const fin = calculerFin(banc);
    expect(fin.classement.map((c) => [c.joueurId, c.blinks])).toEqual([["j1", 3], ["j3", 3], ["j2", 2]]);
    // j3 gagne « Belle collection », j2 « Tirelire » ; l’ordre des deux catégories est tiré au sort.
    const gagnants = fin.blinksFilants.map((b) => banc.partie.joueur(b.gagnants[0] ?? ""));
    const gagnes = () => gagnants.map((j) => j.blinks - (j.id === "j3" ? 2 : 1));
    expect(new Set(gagnants.map((j) => j.id))).toEqual(new Set(["j2", "j3"]));
    banc.horloge.avancer(banc.partie.durees.bonusIntroMs + REVELATION_GAGNANT_MS - 100);
    expect(gagnes()).toEqual([0, 0]);
    banc.horloge.avancer(200);
    expect(gagnes()).toEqual([1, 0]);
    banc.horloge.avancer(banc.partie.durees.bonusParCategorieMs);
    expect(gagnes()).toEqual([1, 1]);
    banc.horloge.avancer(60_000);
    expect(banc.partie.s.phase).toBe("podium");
    expect(gagnes()).toEqual([1, 1]);
  });

  it("chaque catégorie dure 15 s après une introduction de 4 s", () => {
    const banc = preparer();
    calculerFin(banc);
    expect(banc.partie.durees.bonusIntroMs).toBe(4000);
    expect(banc.partie.durees.bonusParCategorieMs).toBe(15_000);
    expect(banc.partie.s.phaseFinA).toBe(banc.horloge.maintenant() + 4000 + 2 * 15_000);
  });

  it("le téléphone reçoit sa place dans chaque catégorie annoncée (0 : pas encore éligible)", () => {
    const banc = preparer();
    banc.partie.s.phase = "tour_joueur";
    const places = (id: string) => new Map((construireEtatPrive(banc.partie, banc.partie.joueur(id)).blinksFilants ?? []).map((c) => [c.id, c]));
    expect(places("j1").get("tirelire")).toMatchObject({ rang: 2, sur: 3 }); // 20 pièces, derrière j2 (40)
    expect(places("j3").get("tirelire")?.rang).toBe(0); // 5 pièces : sous le minimum de la catégorie
    banc.partie.s.phase = "lobby";
    expect(construireEtatPrive(banc.partie, banc.partie.joueur("j2")).blinksFilants).toBeUndefined();
  });

  it("la télé suit les mêmes durées (apps/web/src/lib/filants.ts)", async () => {
    const web = await import("../../web/src/lib/filants.js");
    const banc = preparer();
    expect(web.FILANTS_INTRO_MS).toBe(banc.partie.durees.bonusIntroMs);
    expect(web.FILANTS_PAR_CATEGORIE_MS).toBe(banc.partie.durees.bonusParCategorieMs);
    expect(web.FILANTS_TIRAGE_MS).toBe(banc.partie.durees.tirageMs);
    expect(web.FILANTS_GAGNANT_MS).toBe(REVELATION_GAGNANT_MS);
  });

  it("rappels à mi-partie et à l’avant-dernier tour", () => {
    expect(toursDeRappelFilants(8)).toEqual([5, 7]);
    expect(toursDeRappelFilants(4)).toEqual([3]);
    expect(toursDeRappelFilants(2)).toEqual([]);
  });
});

describe("rattrapage", () => {
  it("affiche la remise de 30 % à la Station et prélève le prix remisé", () => {
    const banc = banc3(); // c’est le tour de j1 : il est arrêté à la Station
    const j = banc.partie.joueur("j1");
    banc.partie.s.etape = "station";
    banc.partie.s.rattrapageActif = true;
    banc.partie.s.enRattrapage = [j.id];
    j.pieces = 20;
    j.tour.presentStation = true;
    banc.partie.s.station = {
      offres: [{ objet: "de_choisi", stock: 2, prixBase: 20 }],
      presents: [j.id],
      ouverte: true,
    };

    const offre = offresPourJoueur(banc.partie, j).find((o) => o.objet === "de_choisi");
    expect(offre).toMatchObject({ prix: 14, prixInitial: 20, achetable: true });
    // la télé montre le même prix que le téléphone, à côté du prix de base
    expect(construireEtatPublic(banc.partie).station?.offres).toEqual([{ objet: "de_choisi", prix: 20, stock: 2, prixRemise: 14 }]);

    banc.partie.transaction(() => {
      acheterStation(banc.partie, j, "de_choisi");
      fermerStation(banc.partie);
    });

    expect(j.pieces).toBe(6);
    expect(j.inventaire).toContain("de_choisi");
    expect(j.stats.piecesDepensees).toBe(14);
    expect(j.tour.valeurRattrapage).toBe(6);
  });

  it("ajoute la prime de +2 au mini-jeu et plafonne la valeur cumulée à 6 pièces par tour", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    const ids = banc.partie.s.joueurs.map((j) => j.id);
    const dernier = banc.partie.joueur("j3");
    for (const j of banc.partie.s.joueurs) j.pieces = 0;
    banc.partie.s.phase = "recompenses";
    banc.partie.s.rattrapageActif = true;
    banc.partie.s.enRattrapage = [dernier.id];
    dernier.tour.valeurRattrapage = 0;
    banc.partie.s.miniJeu = {
      id: "compte-juste",
      numero: 1,
      graine: 1,
      sousPhase: "resultats",
      participants: ids,
      departs: [],
      classement: ids,
      annule: false,
      faitsMarquants: [],
    };

    banc.partie.transaction(() => entrerRecompenses(banc.partie));
    expect(dernier.pieces).toBe(6);
    expect(dernier.tour.valeurRattrapage).toBe(2);

    const plafond = creerBanc({ humains: 3, partie: { botsActifs: false } });
    const idsPlafond = plafond.partie.s.joueurs.map((j) => j.id);
    const joueurPlafonne = plafond.partie.joueur("j3");
    for (const j of plafond.partie.s.joueurs) j.pieces = 0;
    plafond.partie.s.phase = "recompenses";
    plafond.partie.s.rattrapageActif = true;
    plafond.partie.s.enRattrapage = [joueurPlafonne.id];
    joueurPlafonne.tour.valeurRattrapage = 5;
    plafond.partie.s.miniJeu = {
      id: "compte-juste",
      numero: 1,
      graine: 1,
      sousPhase: "resultats",
      participants: idsPlafond,
      departs: [],
      classement: idsPlafond,
      annule: false,
      faitsMarquants: [],
    };

    plafond.partie.transaction(() => entrerRecompenses(plafond.partie));
    expect(joueurPlafonne.pieces).toBe(5);
    expect(joueurPlafonne.tour.valeurRattrapage).toBe(6);
  });

  it("reste désactivé quand l’option de rattrapage est coupée", () => {
    const banc = banc3({ partie: { rattrapage: false } });
    installer(banc, { j1: { blinks: 2 }, j2: { blinks: 1 }, j3: { blinks: 0 } });

    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "annonce_tour");

    expect(banc.partie.s.rattrapageActif).toBe(false);
    expect(banc.partie.s.enRattrapage).toEqual([]);
  });
});
