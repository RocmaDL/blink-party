import { describe, expect, it } from "vitest";
import { entrerBonusFin } from "../src/moteur/fin-moteur.js";
import { entrerRecompenses } from "../src/moteur/recompenses.js";
import { acheterStation, fermerStation, offresPourJoueur } from "../src/moteur/station-moteur.js";
import { construireEtatPublic } from "../src/moteur/vues.js";
import { avancerJusqua, banc3, creerBanc, installer } from "./aides.js";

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
  it("annonce les catégories au lobby, en tire deux et applique le départage de catégorie au podium", () => {
    const banc = creerBanc({ humains: 3, partie: { botsActifs: false } });
    const annonce = construireEtatPublic(banc.partie);
    expect(annonce.phase).toBe("lobby");
    expect(annonce.categoriesBlinksFilants).toHaveLength(12);
    banc.partie.s.tour = 1;
    banc.partie.s.phase = "bonus_fin";

    installer(banc, {
      j1: { blinks: 3, pieces: 20 },
      j2: { blinks: 2, pieces: 5 },
      j3: { blinks: 2, pieces: 40 },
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
    expect(parCategorie.get("tirelire")?.gagnants).toEqual(["j3"]);
    expect(parCategorie.get("collectionneur")?.top?.slice(0, 2).map((j) => j.joueurId)).toEqual(["j3", "j1"]);
    expect(fin.classement[0]?.joueurId).toBe("j3");
    expect(fin.classement.map((j) => j.blinks)).toEqual([4, 3, 2]);

    banc.horloge.avancer(60_000);
    expect(banc.partie.s.phase).toBe("podium");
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
      fenetreFinA: 15_000,
      ouverte: true,
    };

    const offre = offresPourJoueur(banc.partie, j).find((o) => o.objet === "de_choisi");
    expect(offre).toMatchObject({ prix: 14, prixInitial: 20, achetable: true });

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
