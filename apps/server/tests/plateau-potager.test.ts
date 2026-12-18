import { describe, expect, it } from "vitest";
import { navetteOuverteAuTour, PLATEAU_POTAGER_SATURNE } from "@blink/shared";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Partie } from "../src/moteur/partie.js";
import { replacerBlink } from "../src/moteur/blink-moteur.js";
import { GRAPHE, GraphePlateau } from "../src/moteur/plateau.js";

describe("plateau Potager de Saturne par défaut", () => {
  it("utilise 64 cases, P00 comme départ et le premier emplacement valide du Blink", () => {
    const partie = new Partie({ code: "ABCD", horloge: new HorlogeSimulee() });
    expect(partie.graphe.ids).toHaveLength(64);
    expect(partie.graphe.ids[0]).toBe("P00");
    expect(partie.s.plateauId).toBe("potager-saturne");
    expect(partie.s.caseBlink).toBe("P01");
    expect(GRAPHE.plateau.id).toBe("potager-saturne");

    const entree = partie.rejoindre("appareil-1");
    if (!entree.joueurId) throw new Error("entrée refusée");
    const capitaine = partie.joueur(entree.joueurId);
    partie.definirProfil(capitaine.id, { pseudo: "Joueur", astre: capitaine.astre, couleur: capitaine.couleur });
    partie.ajouterBot(capitaine.id);
    partie.ajouterBot(capitaine.id);
    partie.lancer(capitaine.id);
    expect(partie.s.joueurs.map((j) => j.position)).toEqual(["P00", "P00", "P00"]);
  });

  it("permet une seule navette par tour et applique navetteRetour en arrière", () => {
    const graphe = new GraphePlateau(PLATEAU_POTAGER_SATURNE);
    for (const [depart, navette, branche] of [
      ["P03", 1, "N1a"],
      ["P13", 2, "N2a"],
      ["P23", 3, "N3a"],
    ] as const) {
      const ouverte = new Set([navetteOuverteAuTour(navette)]);
      expect(graphe.suivantsOuverts(depart, "avant", ouverte)).toContain(branche);
      expect(graphe.suivantsOuverts(depart, "avant", new Set([navette % 3 + 1]))).not.toContain(branche);
    }

    expect(graphe.suivantsOuverts("P24", "arriere", new Set([1]))).toContain("N1c");
    expect(graphe.suivantsOuverts("P24", "arriere", new Set([2]))).not.toContain("N1c");
    expect(graphe.suivantsOuverts("P34", "arriere", new Set([2]))).toContain("N2c");
    expect(graphe.suivantsOuverts("P04", "arriere", new Set([3]))).toContain("N3c");
  });

  it("garde le Blink sur l’un des huit emplacements déclarés après chaque déplacement", () => {
    const partie = new Partie({ code: "ABCD", horloge: new HorlogeSimulee() });
    expect(partie.graphe.emplacementsBlink).toEqual(["P01", "P02", "P11", "P12", "P21", "P22", "P31", "P32"]);
    for (const emplacement of partie.graphe.emplacementsBlink) {
      partie.s.caseBlink = emplacement;
      partie.s.blinkAchete = true;
      replacerBlink(partie);
      expect(partie.graphe.emplacementsBlink).toContain(partie.s.caseBlink);
      expect(partie.s.caseBlink).not.toBe(emplacement);
    }
  });
});
