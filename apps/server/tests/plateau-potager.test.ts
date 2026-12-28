import { describe, expect, it } from "vitest";
import { navettesOuvertesAuTour } from "@blink/shared";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { replacerBlink } from "../src/moteur/blink-moteur.js";
import { annonceNavettes } from "../src/moteur/phases.js";
import { GRAPHE } from "../src/moteur/plateau.js";
import { listeNavettesOuvertes } from "../src/moteur/route-moteur.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { toutOuvert } from "./aides.js";

const TOUTES = new Set([1, 2, 3]);
const chemins = (routes: string[][]): string[] => routes.map((r) => r.join(">")).sort();

/** Une partie lancée sur le plateau par défaut, tout ouvert : un humain et deux bots. */
function partieLancee(): Partie {
  const partie = new Partie({ code: "ABCD", horloge: new HorlogeSimulee(), reglages: toutOuvert() });
  const entree = partie.rejoindre("appareil-1");
  if (!entree.joueurId) throw new Error("entrée refusée");
  const capitaine = partie.joueur(entree.joueurId);
  partie.definirProfil(capitaine.id, { pseudo: "Joueur", astre: capitaine.astre, couleur: capitaine.couleur });
  partie.ajouterBot(capitaine.id);
  partie.ajouterBot(capitaine.id);
  partie.lancer(capitaine.id);
  return partie;
}

describe("plateau Potager de Saturne par défaut", () => {
  it("utilise 78 cases et la place de départ D0, et le premier emplacement valide du Blink", () => {
    const partie = new Partie({ code: "ABCD", horloge: new HorlogeSimulee() });
    expect(partie.graphe.ids).toHaveLength(79);
    expect(partie.graphe.ids[0]).toBe("D0");
    expect(partie.s.plateauId).toBe("potager-saturne");
    expect(partie.graphe.emplacementsBlink).toContain(partie.s.caseBlink);
    expect(GRAPHE.plateau.id).toBe("potager-saturne");

    expect(partieLancee().s.joueurs.map((j) => j.position)).toEqual(["D0", "D0", "D0"]);
  });

  it("la place de départ a une seule sortie, et personne n’y revient", () => {
    expect(GRAPHE.type("D0")).toBe("depart");
    expect(chemins(GRAPHE.routes("D0", 3, "avant", new Set([1])))).toEqual(["P00>P01>P02"]);
    // Demi-tour au premier tour : on sort quand même, puis on recule sur l’anneau.
    expect(chemins(GRAPHE.routes("D0", 3, "arriere", new Set([1])))).toEqual(["P00>P39>P38"]);
    expect(chemins(GRAPHE.routes("P02", 4, "arriere", TOUTES))).toEqual(["P01>P00>P39>P38"]);
    expect(GRAPHE.reculerSurAnneau("P01", 3)).toBe("P38");
    expect(GRAPHE.destinations()).toHaveLength(78);
    expect(GRAPHE.destinations()).not.toContain("D0");
    expect(GRAPHE.distance("D0", "P11")).toBe(11);
  });

  it("un vaisseau traverse en un seul pas, s’il est à quai, et jamais à reculons", () => {
    for (const [navette, depart, arrivee] of [[1, "P03", "P24"], [2, "P13", "P34"], [3, "P23", "P04"]] as const) {
      expect(GRAPHE.suivantsOuverts(depart, "avant", new Set([navette]))).toContain(arrivee);
      expect(GRAPHE.suivantsOuverts(depart, "avant", new Set([(navette % 3) + 1]))).not.toContain(arrivee);
      expect(GRAPHE.suivantsOuverts(arrivee, "arriere", TOUTES)).not.toContain(depart);
      expect(GRAPHE.navetteDuPas(depart, arrivee)).toBe(navette);
      expect(GRAPHE.estVol(depart, arrivee)).toBe(true);
    }
    expect(GRAPHE.navetteDuPas("P23", "P24")).toBeNull();
    expect(GRAPHE.aDesNavettes()).toBe(true);
  });

  it("deux vaisseaux à quai par tour (réglage), les trois avec la Clé de navette", () => {
    expect([1, 2, 3, 4].map((tour) => navettesOuvertesAuTour(tour, 2))).toEqual([[1, 2], [2, 3], [3, 1], [1, 2]]);
    expect([1, 2, 3, 4].map((tour) => navettesOuvertesAuTour(tour, 1))).toEqual([[1], [2], [3], [1]]);
    expect(navettesOuvertesAuTour(2, 3)).toEqual([2, 3, 1]);
    const partie = partieLancee();
    partie.s.tour = 1;
    const [j] = partie.s.joueurs;
    if (!j) throw new Error("aucun joueur");
    expect(partie.reglages.navettes_ouvertes).toBe(2);
    expect(listeNavettesOuvertes(partie)).toEqual([1, 2]);
    expect(partie.etatPublic().plateau).toMatchObject({ navetteOuverte: 1, navettesOuvertes: [1, 2] });
    j.tour.modif.cleNavette = true;
    expect(listeNavettesOuvertes(partie, j)).toEqual([1, 2, 3]);
  });

  it("l’annonce du tour cite tous les vaisseaux à quai", () => {
    expect(annonceNavettes([])).toBe("");
    expect(annonceNavettes([2])).toBe(" : la navette 2 est ouverte");
    expect(annonceNavettes([1, 2])).toBe(" : la navette 1 est ouverte, la navette 2 aussi");
    expect(annonceNavettes([1, 2, 3])).toBe(" : la navette 1 est ouverte, les navettes 2 et 3 aussi");
  });

  it("reprend une partie enregistrée sur l’ancien plateau : plus aucune case disparue", () => {
    const partie = partieLancee();
    const etat = JSON.parse(JSON.stringify(partie.instantaneArret())) as EtatMoteur;
    const [a, b, c] = etat.joueurs;
    if (!a || !b || !c) throw new Error("il faut trois joueurs");
    a.position = "N1b";
    b.position = "N3c";
    c.position = "Z9";
    a.tour.routes = [{ suivante: "N1a", chemin: ["N1a", "N1b"], libelle: "Navette 1" }];
    a.tour.routeChoisie = "N1a";
    etat.pieges = [{ caseId: "N2b", poseurId: b.id, jusquAuTour: 4 }];
    etat.caseBlink = "N2a";
    const horloge = new HorlogeSimulee();
    const reprise = Partie.restaurer({ code: "ABCD", horloge }, etat);
    expect(reprise.s.joueurs.map((j) => j.position)).toEqual(["P24", "P04", "D0"]);
    expect(reprise.s.pieges.map((p) => p.caseId)).toEqual(["P34"]);
    expect(reprise.graphe.emplacementsBlink).toContain(reprise.s.caseBlink);
    expect(reprise.s.joueurs[0]?.tour).toMatchObject({ routes: [], routeChoisie: null });
    horloge.avancer(120_000);
    expect(reprise.s.joueurs.every((j) => j.position !== null && reprise.graphe.existe(j.position))).toBe(true);
  });

  it("garde le Blink sur une case bleue après chaque déplacement", () => {
    const partie = new Partie({ code: "ABCD", horloge: new HorlogeSimulee() });
    const bleues = partie.graphe.ids.filter((c) => partie.graphe.type(c) === "bleue");
    expect(partie.graphe.emplacementsBlink).toEqual(bleues);
    expect(bleues).toHaveLength(36);
    for (const emplacement of partie.graphe.emplacementsBlink) {
      partie.s.caseBlink = emplacement;
      partie.s.blinkAchete = true;
      replacerBlink(partie);
      expect(partie.graphe.emplacementsBlink).toContain(partie.s.caseBlink);
      expect(partie.s.caseBlink).not.toBe(emplacement);
    }
  });
});
