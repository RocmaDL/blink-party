// Les 9 objets du 31 en tour par tour : utilisés au début de son propre tour (étape « choix »), effet immédiat.
import { describe, expect, it } from "vitest";
import { OBJETS } from "@blink/shared";
import { REGISTRE_OBJETS } from "../src/objets/index.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { resoudreCaseJoueur } from "../src/moteur/resolution-moteur.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaTour, banc3, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

/** Le joueur actif utilise un objet pendant l’étape « choix » (avant son dé). */
function utiliser(banc: Banc, joueurId: string, objet: string, extra: { cible?: string; valeur?: number } = {}): void {
  banc.partie.agir(joueurId, { type: "utiliser_objet", objet: objet as never, ...extra });
}

describe("registre des objets", () => {
  it("contient les 9 objets du 31 et leurs prix viennent de reglages.json", () => {
    expect([...REGISTRE_OBJETS.keys()].sort()).toEqual([...OBJETS].sort());
    for (const id of OBJETS) expect(REGLAGES.objets[id]?.prix).toBeGreaterThan(0);
  });

  it("répartit les objets en trois couches : protections, ciblages, déplacement", () => {
    const couche = (id: string): number | undefined => REGISTRE_OBJETS.get(id as never)?.couche;
    expect(couche("bouclier")).toBe(1);
    for (const id of ["main_baladeuse", "ancre", "echangeur", "peau_de_banane"]) expect(couche(id)).toBe(2);
    for (const id of ["de_double", "de_choisi", "demi_tour", "cle_navette"]) expect(couche(id)).toBe(3);
  });
});

describe("règles d’utilisation", () => {
  it("un objet qu’on ne possède pas est refusé", () => {
    const banc = banc3();
    expect(() => utiliser(banc, "j1", "bouclier")).toThrow(/pas cet objet/);
  });

  it("2 objets au plus par tour, jamais deux fois le même", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["bouclier", "bouclier", "de_double"] } });
    utiliser(banc, "j1", "bouclier");
    expect(() => utiliser(banc, "j1", "bouclier")).toThrow(/déjà utilisé cet objet/);
    utiliser(banc, "j1", "de_double");
    expect(banc.partie.joueur("j1").tour.utilisations).toHaveLength(2);
    installer(banc, { j1: { inventaire: ["demi_tour"] } });
    expect(() => utiliser(banc, "j1", "demi_tour")).toThrow(/2 objets/);
  });

  it("un objet ciblé demande d’abord la cible (action « cible »), puis s’applique tout de suite", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] } });
    utiliser(banc, "j1", "ancre");
    const attendu = banc.partie.etatPrive("j1")?.actionAttendue;
    expect(attendu).toMatchObject({ type: "cible", objet: "ancre" });
    expect(attendu && attendu.type === "cible" ? attendu.ciblesPossibles.sort() : []).toEqual(["j2", "j3"]);
    utiliser(banc, "j1", "ancre", { cible: "j2" });
    expect(banc.partie.joueur("j1").inventaire).toEqual([]);
    expect(banc.partie.joueur("j2").tour.modif.ancre).toBe(true);
  });

  it("une cible invalide (soi-même, inconnue) est refusée", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] } });
    expect(() => utiliser(banc, "j1", "ancre", { cible: "j1" })).toThrow(/cible/);
    expect(() => utiliser(banc, "j1", "ancre", { cible: "zzz" })).toThrow(/cible/);
  });

  it("le Dé choisi exige une valeur de 1 à 6", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["de_choisi"] } });
    expect(() => utiliser(banc, "j1", "de_choisi")).toThrow(/entre 1 et 6/);
    expect(() => utiliser(banc, "j1", "de_choisi", { valeur: 9 })).toThrow(/entre 1 et 6/);
    utiliser(banc, "j1", "de_choisi", { valeur: 5 });
  });

  it("les objets ne s’utilisent qu’avant le dé, et seulement à son tour", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["bouclier", "bouclier"] }, j2: { inventaire: ["bouclier"] } });
    expect(() => utiliser(banc, "j2", "bouclier")).toThrow(/pas ton tour/);
    banc.partie.agir("j1", { type: "lancer_de" });
    expect(() => utiliser(banc, "j1", "bouclier")).toThrow(/avant le dé/);
    expect(banc.partie.etatPrive("j1")?.actionAttendue).toMatchObject({ type: "mon_tour", objetsUtilisables: [], deJaLance: true });
  });
});

describe("objets qui modifient son déplacement", () => {
  it("Dé double : la valeur est la somme de deux dés", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["de_double"] } });
    utiliser(banc, "j1", "de_double");
    lancerDeImpose(banc, 4);
    const j1 = banc.partie.joueur("j1");
    expect(j1.tour.valeursDe).toHaveLength(2);
    expect(j1.tour.valeursDe[0]).toBe(4);
    expect(j1.tour.deFinal).toBe(4 + (j1.tour.valeursDe[1] as number));
    expect(evenementsDe(banc, "de")[0]).toMatchObject({ joueurId: "j1", total: j1.tour.deFinal });
  });

  it("Dé choisi : remplace la valeur du dé", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["de_choisi"] } });
    utiliser(banc, "j1", "de_choisi", { valeur: 6 });
    banc.partie.agir("j1", { type: "lancer_de" });
    expect(banc.partie.joueur("j1").tour.deFinal).toBe(6);
  });

  it("Demi-tour : le pion avance dans le sens inverse", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A5", inventaire: ["demi_tour"] }, j2: { position: "A5" } });
    utiliser(banc, "j1", "demi_tour");
    lancerDeImpose(banc, 2);
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.joueur("j1").position).toBe("A3");
    expect(banc.partie.joueur("j2").position).toBe("A5");
  });

  it("Clé de navette : ouvre les 3 navettes pour ce joueur seulement", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A18", inventaire: ["cle_navette"] }, j2: { position: "A18" } });
    utiliser(banc, "j1", "cle_navette");
    lancerDeImpose(banc, 2);
    avancerJusquaEtape(banc, "route", "j1");
    // Tour 1 : les navettes 1 et 2 sont ouvertes, pas la 3. Seul j1 a le choix à la fourche A19.
    expect(banc.partie.joueur("j1").position).toBe("A19");
    expect(banc.partie.joueur("j1").tour.routes.map((r) => r.chemin.join(">")).sort()).toEqual(["A20", "N3a"]);
    const attendu = banc.partie.etatPrive("j1")?.actionAttendue;
    expect(attendu).toMatchObject({ type: "route", parDefaut: expect.any(String) });
    expect(attendu && attendu.type === "route" ? attendu.choix.map((c) => c.direction).sort() : []).toEqual(["A20", "N3a"]);
    expect(banc.partie.etatPrive("j2")?.actionAttendue?.type).toBe("attente");
    banc.partie.agir("j1", { type: "choisir_route", direction: "N3a" });
    avancerJusquaTour(banc, "j2");
    // Le pion a emprunté la navette 3 (fermée sans la clé) : son dernier pas est sur N3a.
    expect(evenementsDe(banc, "pas").filter((e) => e.joueurId === "j1").map((e) => e.vers)).toEqual(["A19", "N3a"]);
    // j2 n’a pas la clé : pas de choix, il continue sur l’anneau.
    lancerDeImpose(banc, 2);
    let etapes = "";
    avancerJusqua(banc, () => { etapes += banc.partie.s.etape ?? ""; return banc.partie.s.joueurActifId === "j3"; }, undefined, 50);
    expect(etapes).not.toContain("route");
    expect(evenementsDe(banc, "pas").filter((e) => e.joueurId === "j2").map((e) => e.vers)).toEqual(["A19", "A20"]);
  });
});

describe("objets qui ciblent un joueur", () => {
  it("Main baladeuse : vole 6 pièces tout de suite, ou ce que la cible possède", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 10, inventaire: ["main_baladeuse"] }, j2: { pieces: 9 }, j3: { pieces: 4, inventaire: ["main_baladeuse"] } });
    utiliser(banc, "j1", "main_baladeuse", { cible: "j2" });
    expect(banc.partie.joueur("j2").pieces).toBe(3);
    expect(banc.partie.joueur("j1").pieces).toBe(16);
    expect(evenementsDe(banc, "objet_utilise")[0]).toMatchObject({ joueurId: "j1", cible: "j2", objet: "main_baladeuse" });
    // Au tour de j3, le second voleur prend ce qui reste.
    avancerJusquaTour(banc, "j3");
    utiliser(banc, "j3", "main_baladeuse", { cible: "j2" });
    expect(banc.partie.joueur("j2").pieces).toBe(1);
    expect(banc.partie.joueur("j3").pieces).toBeGreaterThanOrEqual(7);
  });

  it("deux joueurs qui se volent à tour de rôle : les deux effets ont lieu", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 10, inventaire: ["main_baladeuse"] }, j2: { pieces: 10, inventaire: ["main_baladeuse"] } });
    utiliser(banc, "j1", "main_baladeuse", { cible: "j2" });
    avancerJusquaTour(banc, "j2");
    utiliser(banc, "j2", "main_baladeuse", { cible: "j1" });
    // Pas de cases : seuls les vols comptent.
    expect(evenementsDe(banc, "objet_utilise").filter((e) => e.objet === "main_baladeuse")).toHaveLength(2);
    expect(evenementsDe(banc, "pieces").filter((e) => e.raison === "main baladeuse")).toHaveLength(4);
    const j1 = banc.partie.joueur("j1");
    const j2 = banc.partie.joueur("j2");
    expect(j1.pieces + j2.pieces).toBeGreaterThanOrEqual(20); // les cases du tour de j1 ont pu rapporter ou coûter 4
  });

  it("Bouclier : posé à son tour, il annule le premier objet qui cible son porteur et est consommé ; l’attaquant perd son objet", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["bouclier"] }, j2: { pieces: 8, inventaire: ["main_baladeuse"] }, j3: { pieces: 8, inventaire: ["main_baladeuse"] } });
    utiliser(banc, "j1", "bouclier");
    expect(banc.partie.joueur("j1").tour.modif.bouclier).toBe(true);
    expect(banc.rec.etats.at(-1)?.joueurs.find((j) => j.id === "j1")?.effets).toContain("bouclier");
    const piecesJ1 = banc.partie.joueur("j1").pieces;
    avancerJusquaTour(banc, "j2");
    const piecesJ1Avant = banc.partie.joueur("j1").pieces;
    expect(banc.partie.joueur("j1").tour.modif.bouclier).toBe(true); // le bouclier survit aux tours des autres
    utiliser(banc, "j2", "main_baladeuse", { cible: "j1" });
    expect(banc.partie.joueur("j1").pieces).toBe(piecesJ1Avant);
    expect(piecesJ1Avant).toBeGreaterThanOrEqual(piecesJ1 - 3);
    expect(banc.partie.joueur("j2").inventaire).toEqual([]);
    expect(banc.partie.joueur("j1").tour.modif.bouclier).toBe(false);
    const bloque = evenementsDe(banc, "objet_utilise").find((e) => e.joueurId === "j2");
    expect(bloque?.effet).toMatch(/bouclier/i);
    // Le bouclier est consommé : le suivant passe.
    avancerJusquaTour(banc, "j3");
    const avant = banc.partie.joueur("j1").pieces;
    utiliser(banc, "j3", "main_baladeuse", { cible: "j1" });
    expect(banc.partie.joueur("j1").pieces).toBe(avant - Math.min(6, avant));
  });

  it("Bouclier : expire au début du prochain tour de son porteur", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["bouclier"] } });
    utiliser(banc, "j1", "bouclier");
    avancerJusqua(banc, () => banc.partie.s.tour === 2 && banc.partie.s.phase === "tour_joueur" && banc.partie.s.joueurActifId === "j1" && banc.partie.s.etape === "choix", undefined, 50);
    expect(banc.partie.joueur("j1").tour.modif.bouclier).toBe(false);
  });

  it("Bouclier : n’empêche pas la Peau de banane (elle vise une case)", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["bouclier"] }, j2: { position: "A5", inventaire: ["peau_de_banane"] } });
    utiliser(banc, "j1", "bouclier");
    avancerJusquaTour(banc, "j2");
    installer(banc, { j2: { position: "A5", inventaire: ["peau_de_banane"] } });
    utiliser(banc, "j2", "peau_de_banane", { cible: "j1" });
    expect(banc.partie.s.pieges).toHaveLength(1);
    expect(banc.partie.joueur("j1").tour.modif.bouclier).toBe(true);
  });

  it("Ancre : divise le dé de la cible par 2 à son prochain tour (arrondi au supérieur, minimum 1)", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] } });
    utiliser(banc, "j1", "ancre", { cible: "j2" });
    expect(() => utiliser(banc, "j1", "ancre", { cible: "j2" })).toThrow(/pas cet objet/); // déjà consommée
    lancerDeImpose(banc, 3);
    expect(banc.partie.joueur("j1").tour.deFinal).toBe(3);
    avancerJusquaTour(banc, "j2");
    expect(banc.partie.joueur("j2").tour.modif.ancre).toBe(true); // elle a survécu jusqu’à son tour
    lancerDeImpose(banc, 5);
    expect(banc.partie.joueur("j2").tour.deFinal).toBe(3);
    expect(banc.partie.joueur("j2").tour.modif.ancre).toBe(false); // consommée
    avancerJusquaTour(banc, "j3");
    lancerDeImpose(banc, 1);
    expect(banc.partie.joueur("j3").tour.deFinal).toBe(1);
  });

  it("Ancre contre Dé double : l’Ancre divise le total des deux dés", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] }, j2: { inventaire: ["de_double"] } });
    utiliser(banc, "j1", "ancre", { cible: "j2" });
    avancerJusquaTour(banc, "j2");
    utiliser(banc, "j2", "de_double");
    lancerDeImpose(banc, 6);
    const j2 = banc.partie.joueur("j2");
    const somme = j2.tour.valeursDe.reduce((a, b) => a + b, 0);
    expect(j2.tour.valeursDe).toHaveLength(2);
    expect(j2.tour.deFinal).toBe(Math.max(1, Math.ceil(somme / 2)));
    expect(j2.tour.deFinal).toBeLessThan(somme);
  });

  it("Ancre contre Dé choisi : le total choisi est aussi divisé", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] }, j2: { inventaire: ["de_choisi"] } });
    utiliser(banc, "j1", "ancre", { cible: "j2" });
    avancerJusquaTour(banc, "j2");
    utiliser(banc, "j2", "de_choisi", { valeur: 6 });
    banc.partie.agir("j2", { type: "lancer_de" });
    expect(banc.partie.joueur("j2").tour.deFinal).toBe(3);
  });

  it("Échangeur de places : échange les positions tout de suite, avant le déplacement", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A2", inventaire: ["echangeur"] }, j2: { position: "A9" }, j3: { position: "A14" } });
    utiliser(banc, "j1", "echangeur", { cible: "j2" });
    expect(banc.partie.joueur("j1").position).toBe("A9");
    expect(banc.partie.joueur("j2").position).toBe("A2");
    const deplacements = evenementsDe(banc, "deplacement");
    expect(deplacements.map((e) => `${e.joueurId}:${e.chemin.join(">")}`)).toEqual(["j1:A2>A9", "j2:A9>A2"]);
  });

  it("un échange se fait avec la position que la cible occupe à ce moment-là", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A2", inventaire: ["echangeur"] }, j2: { position: "A9" }, j3: { position: "A14", inventaire: ["echangeur"] } });
    utiliser(banc, "j1", "echangeur", { cible: "j2" });
    avancerJusquaTour(banc, "j3");
    installer(banc, { j2: { position: "A2" }, j3: { position: "A14" } });
    utiliser(banc, "j3", "echangeur", { cible: "j2" });
    expect(banc.partie.joueur("j3").position).toBe("A2");
    expect(banc.partie.joueur("j2").position).toBe("A14");
  });

  it("un joueur en veille (absent depuis 2 tours) n’est pas ciblable", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] } });
    const j3 = banc.partie.joueur("j3");
    j3.connecte = false;
    j3.toursAbsence = 2;
    expect(() => utiliser(banc, "j1", "ancre", { cible: "j3" })).toThrow(/cible/);
    // Un joueur simplement déconnecté (moins de 2 tours) reste ciblable.
    j3.toursAbsence = 1;
    utiliser(banc, "j1", "ancre", { cible: "j3" });
  });
});

describe("Peau de banane", () => {
  it("pose un piège 3 à 6 cases devant la cible ; le poseur y échappe, le premier autre joueur arrêté dessus perd 5 pièces", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["peau_de_banane"], pieces: 10 }, j2: { position: "A5", pieces: 10 }, j3: { pieces: 10 } });
    utiliser(banc, "j1", "peau_de_banane", { cible: "j2" });
    const piege = banc.partie.s.pieges[0];
    expect(piege).toBeDefined();
    const distance = banc.partie.graphe.distance("A5", piege?.caseId ?? "A5");
    expect(distance).toBeGreaterThanOrEqual(3);
    expect(distance).toBeLessThanOrEqual(6);
    expect(piege?.poseurId).toBe("j1");
    expect(piege?.jusquAuTour).toBe(3); // dure 3 tours : 1, 2 et 3

    // Le piège est placé sur une case rouge (−2) : le poseur s’y arrête sans perdre plus ; le premier autre joueur
    // arrêté dessus (j3) perd 5 en plus ; le piège disparaît pour le suivant (j2).
    if (piege) piege.caseId = "A2";
    const arriver = (id: string): void => {
      const j = banc.partie.joueur(id);
      j.position = "A2";
      j.pieces = 10;
      j.tour.adeplace = true;
      j.tour.arriveSurBlink = false;
      banc.partie.transaction(() => resoudreCaseJoueur(banc.partie, j));
    };
    arriver("j1");
    expect(banc.partie.joueur("j1").pieces).toBe(8);
    expect(banc.partie.s.pieges).toHaveLength(1);
    arriver("j3");
    expect(banc.partie.joueur("j3").pieces).toBe(3);
    expect(banc.partie.s.pieges).toHaveLength(0);
    arriver("j2");
    expect(banc.partie.joueur("j2").pieces).toBe(8);
    const pertes = evenementsDe(banc, "pieces").filter((e) => e.raison === "peau de banane");
    expect(pertes).toHaveLength(1);
    expect(pertes[0]?.joueurId).toBe("j3");
    expect(pertes[0]?.delta).toBe(-5);
  });
});

describe("le prochain dé, tel que la carte du téléphone l’annonce", () => {
  const prochain = (banc: Banc, id: string) => banc.partie.etatPublic().joueurs.find((j) => j.id === id)?.prochainDe;

  it("deux dés, un compte connu, ou à reculons : seulement pour celui qui a joué l’objet, le temps de son tour", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["de_double", "demi_tour"] }, j2: { inventaire: ["de_choisi"] } });
    expect(prochain(banc, "j1")).toBeUndefined();
    utiliser(banc, "j1", "de_double");
    expect(prochain(banc, "j1")).toEqual({ des: 2, connu: 0 });
    utiliser(banc, "j1", "demi_tour");
    expect(prochain(banc, "j1")).toEqual({ des: 2, connu: 0, arriere: true });
    expect(prochain(banc, "j2")).toBeUndefined();
    avancerJusquaTour(banc, "j2");
    expect(prochain(banc, "j1")).toBeUndefined();
    utiliser(banc, "j2", "de_choisi", { valeur: 4 });
    expect(prochain(banc, "j2")).toEqual({ des: 0, connu: 4 });
  });
});
