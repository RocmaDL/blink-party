// Les 9 objets du 31, y compris les objets qui se ciblent en même temps (game-design/01 et 04).
import { describe, expect, it } from "vitest";
import { OBJETS } from "@blink/shared";
import { REGISTRE_OBJETS } from "../src/objets/index.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { resoudreCases } from "../src/moteur/resolution-moteur.js";
import { avancerJusquaPhase, banc3, evenementsDe, imposerDes, installer, type Banc } from "./aides.js";

/** Un joueur utilise un objet pendant la phase objets et dé (avant que le dé soit imposé). */
function utiliser(banc: Banc, joueurId: string, objet: string, extra: { cible?: string; valeur?: number } = {}): void {
  banc.partie.agir(joueurId, { type: "utiliser_objet", objet: objet as never, ...extra });
}

function revelation(banc: Banc, des: number | Record<string, number> = 3): void {
  imposerDes(banc, des);
  avancerJusquaPhase(banc, "revelation");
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

  it("un objet ciblé demande d’abord la cible (action « cible »), puis s’applique", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] } });
    utiliser(banc, "j1", "ancre");
    const attendu = banc.partie.etatPrive("j1")?.actionAttendue;
    expect(attendu).toMatchObject({ type: "cible", objet: "ancre" });
    expect(attendu && attendu.type === "cible" ? attendu.ciblesPossibles.sort() : []).toEqual(["j2", "j3"]);
    utiliser(banc, "j1", "ancre", { cible: "j2" });
    expect(banc.partie.joueur("j1").inventaire).toEqual([]);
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

  it("la fenêtre des objets se ferme à 10 s, avant la fin des 15 s du dé", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["bouclier"] } });
    banc.horloge.avancer(10_100);
    expect(banc.partie.s.phase).toBe("objets_de");
    expect(() => utiliser(banc, "j1", "bouclier")).toThrow(/fermée/);
    expect(banc.partie.etatPrive("j1")?.actionAttendue).toMatchObject({ type: "objets_de", objetsUtilisables: [] });
  });
});

describe("objets qui modifient son déplacement (couche 3)", () => {
  it("Dé double : la valeur est la somme de deux dés", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["de_double"] } });
    utiliser(banc, "j1", "de_double");
    revelation(banc, 4);
    const j1 = banc.partie.joueur("j1");
    expect(j1.tour.valeursDe).toHaveLength(2);
    expect(j1.tour.valeursDe[0]).toBe(4);
    expect(j1.tour.deFinal).toBe(4 + (j1.tour.valeursDe[1] as number));
    expect(banc.partie.joueur("j2").tour.deFinal).toBe(4);
  });

  it("Dé choisi : remplace la valeur du dé", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["de_choisi"] } });
    utiliser(banc, "j1", "de_choisi", { valeur: 6 });
    revelation(banc, 2);
    expect(banc.partie.joueur("j1").tour.deFinal).toBe(6);
  });

  it("Demi-tour : le pion avance dans le sens inverse", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A5", inventaire: ["demi_tour"] }, j2: { position: "A5" }, j3: { position: "A5" } });
    utiliser(banc, "j1", "demi_tour");
    revelation(banc, 2);
    avancerJusquaPhase(banc, "deplacement");
    expect(banc.partie.joueur("j1").position).toBe("A3");
    expect(banc.partie.joueur("j2").position).toBe("A7");
  });

  it("Clé de navette : ouvre les 3 navettes pour ce joueur seulement", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A10", inventaire: ["cle_navette"] }, j2: { position: "A10" }, j3: { position: "A10" } });
    utiliser(banc, "j1", "cle_navette");
    revelation(banc, 2);
    avancerJusquaPhase(banc, "route");
    // Tour 1 : la navette 1 est ouverte, pas la 2. Seul j1 a le choix à la fourche A11.
    expect(banc.partie.joueur("j1").tour.routes.map((r) => r.chemin.join(">")).sort()).toEqual(["A11>A12", "A11>N2a"]);
    expect(banc.partie.joueur("j2").tour.routes).toHaveLength(1);
    expect(banc.partie.etatPrive("j1")?.actionAttendue?.type).toBe("route");
    expect(banc.partie.etatPrive("j2")?.actionAttendue?.type).toBe("attente");
  });
});

describe("objets qui ciblent un joueur (couche 2)", () => {
  it("Main baladeuse : vole 6 pièces, ou ce que la cible possède", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 10, inventaire: ["main_baladeuse"] }, j2: { pieces: 9 }, j3: { pieces: 4, inventaire: ["main_baladeuse"] } });
    utiliser(banc, "j1", "main_baladeuse", { cible: "j2" });
    utiliser(banc, "j3", "main_baladeuse", { cible: "j2" });
    banc.partie.s.ordrePriorite = ["j1", "j3", "j2"];
    revelation(banc);
    // Le premier voleur prend 6 ; le second vole ce qui reste (3).
    expect(banc.partie.joueur("j2").pieces).toBe(0);
    expect(banc.partie.joueur("j1").pieces).toBe(16);
    expect(banc.partie.joueur("j3").pieces).toBe(7);
  });

  it("deux joueurs qui se volent mutuellement : les deux effets ont lieu, l’un après l’autre", () => {
    const banc = banc3();
    installer(banc, { j1: { pieces: 10, inventaire: ["main_baladeuse"] }, j2: { pieces: 10, inventaire: ["main_baladeuse"] } });
    utiliser(banc, "j1", "main_baladeuse", { cible: "j2" });
    utiliser(banc, "j2", "main_baladeuse", { cible: "j1" });
    revelation(banc);
    expect(banc.partie.joueur("j1").pieces).toBe(10);
    expect(banc.partie.joueur("j2").pieces).toBe(10);
    expect(evenementsDe(banc, "objet_utilise").filter((e) => e.objet === "main_baladeuse")).toHaveLength(2);
    expect(evenementsDe(banc, "pieces").filter((e) => e.raison === "main baladeuse")).toHaveLength(4);
  });

  it("Bouclier : annule le premier objet qui cible son porteur et est consommé ; l’attaquant perd son objet", () => {
    const banc = banc3();
    installer(banc, {
      j1: { pieces: 8, inventaire: ["main_baladeuse"] },
      j2: { pieces: 10, inventaire: ["bouclier"] },
      j3: { pieces: 8, inventaire: ["main_baladeuse"] },
    });
    utiliser(banc, "j2", "bouclier");
    utiliser(banc, "j1", "main_baladeuse", { cible: "j2" });
    utiliser(banc, "j3", "main_baladeuse", { cible: "j2" });
    banc.partie.s.ordrePriorite = ["j1", "j3", "j2"];
    revelation(banc);
    // La protection est posée avant les attaques même jouée après : j1 est bloqué, j3 passe.
    expect(banc.partie.joueur("j1").pieces).toBe(8);
    expect(banc.partie.joueur("j1").inventaire).toEqual([]);
    expect(banc.partie.joueur("j3").pieces).toBe(14);
    expect(banc.partie.joueur("j2").pieces).toBe(4);
    expect(banc.partie.joueur("j2").tour.modif.bouclier).toBe(false);
    const bloque = evenementsDe(banc, "objet_utilise").find((e) => e.joueurId === "j1");
    expect(bloque?.effet).toMatch(/bouclier/i);
  });

  it("Bouclier : n’empêche pas la Peau de banane (elle vise une case)", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["peau_de_banane"] }, j2: { position: "A5", inventaire: ["bouclier"] } });
    utiliser(banc, "j2", "bouclier");
    utiliser(banc, "j1", "peau_de_banane", { cible: "j2" });
    revelation(banc);
    expect(banc.partie.s.pieges).toHaveLength(1);
    expect(banc.partie.joueur("j2").tour.modif.bouclier).toBe(true);
  });

  it("Ancre : divise le dé de la cible par 2 (arrondi au supérieur, minimum 1)", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] } });
    utiliser(banc, "j1", "ancre", { cible: "j2" });
    expect(() => utiliser(banc, "j1", "ancre", { cible: "j2" })).toThrow(/pas cet objet/); // déjà consommée
    imposerDes(banc, { j1: 3, j2: 5, j3: 1 });
    avancerJusquaPhase(banc, "revelation");
    expect(banc.partie.joueur("j2").tour.deFinal).toBe(3);
    expect(banc.partie.joueur("j1").tour.deFinal).toBe(3);
    expect(banc.partie.joueur("j3").tour.deFinal).toBe(1);
  });

  it("Ancre contre Dé double : l’Ancre divise le total des deux dés", () => {
    const banc = banc3();
    installer(banc, { j1: { inventaire: ["ancre"] }, j2: { inventaire: ["de_double"] } });
    utiliser(banc, "j1", "ancre", { cible: "j2" });
    utiliser(banc, "j2", "de_double");
    revelation(banc, { j1: 3, j2: 6, j3: 3 });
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
    utiliser(banc, "j2", "de_choisi", { valeur: 6 });
    revelation(banc);
    expect(banc.partie.joueur("j2").tour.deFinal).toBe(3);
  });

  it("Échangeur de places : échange les positions avant le déplacement", () => {
    const banc = banc3();
    installer(banc, { j1: { position: "A2", inventaire: ["echangeur"] }, j2: { position: "A9" }, j3: { position: "A14" } });
    utiliser(banc, "j1", "echangeur", { cible: "j2" });
    revelation(banc);
    expect(banc.partie.joueur("j1").position).toBe("A9");
    expect(banc.partie.joueur("j2").position).toBe("A2");
  });

  it("deux Échangeurs visés sur la même cible se chaînent dans l’ordre de priorité", () => {
    const banc = banc3();
    installer(banc, {
      j1: { position: "A2", inventaire: ["echangeur"] },
      j2: { position: "A9" },
      j3: { position: "A14", inventaire: ["echangeur"] },
    });
    utiliser(banc, "j1", "echangeur", { cible: "j2" });
    utiliser(banc, "j3", "echangeur", { cible: "j2" });
    banc.partie.s.ordrePriorite = ["j1", "j3", "j2"];
    revelation(banc);
    // j1 ↔ j2 : j1 en A9, j2 en A2 ; puis j3 ↔ j2 (qui est en A2) : j3 en A2, j2 en A14.
    expect(banc.partie.joueur("j1").position).toBe("A9");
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
    revelation(banc);
    const piege = banc.partie.s.pieges[0];
    expect(piege).toBeDefined();
    const distance = banc.partie.graphe.distance("A5", piege?.caseId ?? "A5");
    expect(distance).toBeGreaterThanOrEqual(3);
    expect(distance).toBeLessThanOrEqual(6);
    expect(piege?.poseurId).toBe("j1");
    expect(piege?.jusquAuTour).toBe(3); // dure 3 tours : 1, 2 et 3

    // Le piège est placé sur une case rouge (−3) : le poseur s’y arrête sans perdre plus ; le premier autre joueur
    // dans l’ordre de priorité (j3) perd 5 en plus ; le piège disparaît pour le suivant (j2).
    banc.partie.s.caseBlink = "A9";
    if (piege) piege.caseId = "A2";
    for (const j of banc.partie.s.joueurs) {
      j.position = "A2";
      j.pieces = 10;
      j.tour.adeplace = true;
    }
    banc.partie.s.ordrePriorite = ["j3", "j1", "j2"];
    banc.partie.transaction(() => resoudreCases(banc.partie));
    expect(banc.partie.joueur("j1").pieces).toBe(7);
    expect(banc.partie.joueur("j3").pieces).toBe(2);
    expect(banc.partie.joueur("j2").pieces).toBe(7);
    expect(banc.partie.s.pieges).toHaveLength(0);
    const pertes = evenementsDe(banc, "pieces").filter((e) => e.raison === "peau de banane");
    expect(pertes).toHaveLength(1);
    expect(pertes[0]?.joueurId).toBe("j3");
    expect(pertes[0]?.delta).toBe(-5);
  });
});
