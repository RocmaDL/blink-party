// L’outil d’équilibre (outils/equilibre.ts) compte-t-il juste ? Les tours complets, la mécanique principale et les victoires par
// rang décident des réglages des deux plateaux (game-design/05c-deux-plateaux.md) : on les recompte ici à part, sur des parties à
// graine fixe.
import type { Evenement, IdCase, IdJoueur } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { CompteTours, avecMarge, jouer, plateauDe, reglagesDe, type Consigne } from "../outils/equilibre.js";
import { GraphePlateau } from "../src/moteur/plateau.js";

const graphe = (id: string): GraphePlateau => new GraphePlateau(plateauDe({ plateau: id }));
const BOUCLE = Array.from({ length: 22 }, (_, i): IdCase => `P${String(i).padStart(2, "0")}`);

/** Fait marcher un pion de case en case. */
function marcher(compte: CompteTours, cases: IdCase[]): void {
  cases.slice(1).forEach((c, i) => compte.pas(cases[i] as IdCase, c));
}

describe("un tour complet", () => {
  it("se compte à la couture, pas en quittant la place de départ", () => {
    const c = new CompteTours(graphe("potager"));
    marcher(c, ["D0", ...BOUCLE]);
    expect(c.tours).toBe(0);
    marcher(c, ["P21", "P00"]);
    expect(c.tours).toBe(1);
    marcher(c, [...BOUCLE, "P00"]);
    expect(c.tours).toBe(2);
  });

  it("se compte aussi en vol, à Port-Brume", () => {
    const c = new CompteTours(graphe("port-brume"));
    marcher(c, ["D0", "P00", "P01", "P02", "P03", "P10", "P11", "P12", "P13", "P14", "P15", "P16", "P17", "P18"]);
    expect(c.tours).toBe(0);
    marcher(c, ["P18", "P04"]);
    expect(c.tours).toBe(1);
  });

  it("ne se compte pas deux fois en repassant la couture à reculons", () => {
    const c = new CompteTours(graphe("potager"));
    marcher(c, ["P21", "P00", "P21", "P00"]);
    expect(c.tours).toBe(1);
    // Chaos « Recul » depuis P03 : dix cases en arrière, la couture est à refranchir sans compter un tour de plus.
    c.deplacement("P03", "P15", true);
    marcher(c, ["P15", "P16", "P17", "P18", "P19", "P20", "P21", "P00"]);
    expect(c.tours).toBe(1);
    expect(c.aide).toBe(false);
  });

  it("reculer avant d’avoir bouclé ne rapproche pas du tour", () => {
    const c = new CompteTours(graphe("potager"));
    marcher(c, ["D0", "P00", "P21", "P00"]);
    expect(c.tours).toBe(0);
  });

  it("un renvoi au départ garde les tours faits et fait repartir de zéro", () => {
    const c = new CompteTours(graphe("potager"));
    marcher(c, ["P21", "P00", "P21"]);
    c.deplacement("P21", "D0", false);
    expect(c.aide).toBe(false);
    marcher(c, ["D0", ...BOUCLE]);
    expect(c.tours).toBe(1);
    marcher(c, ["P21", "P00"]);
    expect(c.tours).toBe(2);
  });

  it("un échange de places ne franchit rien, mais se retient", () => {
    const c = new CompteTours(graphe("potager"));
    c.deplacement("P20", "P02", false);
    expect(c).toMatchObject({ tours: 0, aide: true });
  });
});

describe("une partie à graine fixe", () => {
  const consigne = (plateau: string): Consigne => ({ joueurs: 4, parties: 1, premiereGraine: 1, duree: 90, sansAttractions: false, plateau, regler: [] });

  it.each(["potager", "port-brume"])("%s : les comptes de l’outil sont ceux du journal de la partie", { timeout: 120_000 }, (id) => {
    const c = consigne(id);
    const g = graphe(id);
    const lire = (graine: number) => {
      const journal: Evenement[] = [];
      return { graine, journal, m: jouer(c, graine, g, reglagesDe(c), (e) => journal.push(e)) };
    };
    // La première partie où personne n’est déplacé sans marcher : le recompte ci-dessous ne suit que des pas.
    let partie = lire(c.premiereGraine);
    while (partie.journal.some((e) => e.type === "deplacement") && partie.graine < 50) partie = lire(partie.graine + 1);
    const { journal, m } = partie;
    expect(journal.some((e) => e.type === "deplacement")).toBe(false);

    const ordre = journal.flatMap((e) => (e.type === "ordre_passage" && e.ordre.length > 0 ? [e.ordre] : [])).at(-1) as IdJoueur[];
    expect(ordre).toHaveLength(4);
    const compter = (vrai: (e: Evenement, j: IdJoueur) => boolean): number[] => ordre.map((j) => journal.filter((e) => vrai(e, j)).length);

    // Recompte à part, sans regarder la couture : la place de chaque case autour de la boucle, celles de l’intérieur comprises. Un
    // pas de plus de la moitié en arrière veut dire que le pion est passé par le début.
    const dedans: Record<IdCase, number> = { D0: 0, CS1: 5, CS2: 6, C0: 7, CE1: 9, CE2: 10, CO1: 11, CO2: 14, J1: 13, J2: 13, J3: 14, J4: 14, J5: 15, J6: 15 };
    const place = (cas: IdCase): number => dedans[cas] ?? Number(cas.slice(1));
    const tours = ordre.map((j) => {
      let faits = 0;
      let mieux = 0;
      for (const e of journal) {
        if (e.type !== "pas" || e.joueurId !== j) continue;
        const ecart = place(e.vers) - place(e.de);
        if (ecart < -11) faits += 1;
        if (ecart > 11) faits -= 1;
        mieux = Math.max(mieux, faits);
      }
      return mieux;
    });
    expect(m.boucles).toEqual(tours);
    expect(Math.max(...tours)).toBeGreaterThan(0); // sinon, cet essai ne vérifie rien
    expect(m.tourBoucle.map((t) => t > 0)).toEqual(tours.map((n) => n > 0));

    expect(m.graines).toEqual(compter((e, j) => e.type === "pousse" && e.temps === "plantee" && e.joueurId === j));
    const vols = new Set(g.plateau.liens.filter((l) => l.navette !== undefined).map((l) => `${l.de}>${l.vers}`));
    expect(m.navettes).toEqual(compter((e, j) => e.type === "pas" && e.joueurId === j && vols.has(`${e.de}>${e.vers}`)));
    const propre = id === "potager" ? m.graines : m.navettes;
    const absente = id === "potager" ? m.navettes : m.graines;
    expect(Math.max(...propre)).toBeGreaterThan(0);
    expect(absente).toEqual([0, 0, 0, 0]);

    expect(m.victoires).toHaveLength(4);
    expect(m.victoires.reduce((a, b) => a + b, 0)).toBe(1);

    // Même graine, même partie : tout résultat peut se refaire.
    expect(lire(partie.graine).m).toEqual(m);
  });
});

it("la marge suit les parties, pas les joueurs", () => {
  // Deux parties de deux joueurs, tous d’accord dans chacune : deux observations, pas quatre.
  const { moyenne, marge } = avecMarge([1, 1, 0, 0], 2);
  expect(moyenne).toBe(0.5);
  expect(marge).toBeCloseTo(1.96 * Math.sqrt(0.5 / 2), 10);
});
