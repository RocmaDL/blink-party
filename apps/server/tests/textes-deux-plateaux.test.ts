// Ce que chaque plateau raconte (docs/superpowers/plans/2026-12-29-deux-plateaux.md, tâche 10) : ses événements, l’astuce de la
// Pousse qui grandit, et le temps de lire ce qu’aucune voix ne dit encore. La règle « rien ne nomme une mécanique absente » se
// vérifie sur des parties entières, dans deux-plateaux.test.ts.
import { readFileSync } from "node:fs";
import { PLATEAUX_PROPOSES, VOIX, aEvenement, dureeVoixMs, plateauParId } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { REGISTRE_EVENEMENTS } from "../src/evenements/index.js";
import { tirerEvenement } from "../src/moteur/evenements-moteur.js";
import { NOTIONS, passages } from "../src/moteur/notions.js";
import { graphePourPlateauId } from "../src/moteur/plateau.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import { avancerJusqua, avancerJusquaTour, banc3, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

const REPLIQUES = JSON.parse(readFileSync(new URL("../../../outils/voix/repliques.json", import.meta.url), "utf8")) as Record<string, string>;
const EVENEMENTS = [...REGISTRE_EVENEMENTS.keys()];

/** Partie lancée sur ce plateau, avec ses paliers, sans aucune astuce déjà dite. */
function enJeu(id: string): Banc {
  return banc3({ notions: true, partie: { plateau: graphePourPlateauId(id)!, reglages: REGLAGES } });
}
const notions = (banc: Banc): string[] => evenementsDe(banc, "notion").map((e) => e.notion);
const detailSerre = (banc: Banc): string | undefined => banc.partie.etatPublic().attraction?.options.find((o) => o.id === "graine")?.detail;

/** Le pion de j1 s’arrête à la Serre et y entre ; `route` : la case à prendre s’il y a une fourche avant. */
function entrerALaSerre(banc: Banc, depuis: string, route?: string): void {
  installer(banc, { j1: { position: depuis, pieces: 40, inventaire: [] } });
  lancerDeImpose(banc, 1);
  if (route) {
    avancerJusqua(banc, () => banc.partie.s.etape === "route", 60_000, 50);
    banc.partie.agir("j1", { type: "choisir_route", direction: route });
  }
  avancerJusqua(banc, () => banc.partie.s.etape === "halte" || banc.partie.s.etape === "attraction", 60_000, 50);
  if (banc.partie.s.etape === "halte") banc.partie.agir("j1", { type: "repondre_halte", entrer: true });
  avancerJusqua(banc, () => banc.partie.s.attraction?.ouverte === true, 60_000, 50);
}

describe("les événements vont au plateau", () => {
  it("chaque événement du jeu arrive sur au moins un plateau proposé, et chaque plateau en garde assez pour ne pas se répéter", () => {
    const plateaux = PLATEAUX_PROPOSES.map((id) => plateauParId(id)!);
    expect(EVENEMENTS.filter((e) => !plateaux.some((p) => aEvenement(p, e)))).toEqual([]);
    for (const p of plateaux) {
      // Sans liste, comme Grand Saturne : tous.
      expect((p.evenements ?? []).filter((e) => !EVENEMENTS.includes(e)), p.id).toEqual([]);
      expect(EVENEMENTS.filter((e) => aEvenement(p, e)).length, p.id).toBeGreaterThanOrEqual(8);
    }
  });

  it("le jardin reste au Potager, le Grand départ à Port-Brume, et Grand Saturne a tout", () => {
    const absents = (id: string): string[] => EVENEMENTS.filter((e) => !aEvenement(plateauParId(id)!, e)).sort();
    expect(absents("port-brume")).toEqual(["citrouille_geante", "floraison", "grand_arrosage"]);
    expect(absents("potager")).toEqual(["grand_depart"]);
    expect(absents("potager-saturne")).toEqual([]);
  });

  it.each([...PLATEAUX_PROPOSES])("le tirage suit la liste : %s", (id) => {
    const { partie: p } = enJeu(id);
    p.s.tour = 7;
    const tires = new Set(Array.from({ length: 300 }, () => tirerEvenement(p)?.id));
    expect([...tires].filter((e) => e === undefined || !aEvenement(p.graphe.plateau, e))).toEqual([]);
    expect(tires.size).toBeGreaterThan(5);
  });
});

describe("la Pousse qui grandit", () => {
  it("la mécanique ouverte dès le premier tour se présente avant le premier joueur : la Pousse au Potager, la navette au port", () => {
    for (const [id, attendu] of [["potager", ["pousse"]], ["port-brume", ["navette"]], ["potager-saturne", []]] as const) {
      const banc = enJeu(id);
      avancerJusquaTour(banc, "j1");
      expect(banc.partie.s.tour, id).toBe(1);
      expect(notions(banc), id).toEqual(attendu);
    }
  });

  it("en entrant à la Serre, il ne reste que le rappel ; le prix de la Pousse est écrit, et double le soir", () => {
    const banc = enJeu("potager");
    avancerJusquaTour(banc, "j1");
    entrerALaSerre(banc, "P01");
    expect(evenementsDe(banc, "notion").map((e) => [e.notion, e.premiere])).toEqual([["pousse", true], ["pousse", false]]);
    expect(detailSerre(banc)).toBe("Qui passe sur ta Pousse te paie 3\u00a0pièces, puis 5, puis 8");
    const soir = enJeu("potager");
    avancerJusquaTour(soir, "j1");
    soir.partie.s.tour = soir.partie.s.toursTotal;
    entrerALaSerre(soir, "P01");
    expect(detailSerre(soir)).toBe("Qui passe sur ta Pousse te paie 6\u00a0pièces, puis 10, puis 16");
  });

  it("à Grand Saturne, la Pousse garde son prix, et la Serre sa phrase", () => {
    const banc = enJeu("potager-saturne");
    avancerJusquaTour(banc, "j1");
    banc.partie.s.tour = Math.ceil(banc.partie.s.toursTotal * 0.8);
    entrerALaSerre(banc, "P02", "B1a");
    expect(passages(banc.partie, "pousse")).toBe(0);
    expect(notions(banc)).toContain("serre");
    expect(detailSerre(banc)).toMatch(/te paie \d+\u00a0pièces$/);
  });
});

describe("un texte sans voix juste", () => {
  it("voix.json dit la même chose que repliques.json : sinon la télé lirait un texte et en dirait un autre", () => {
    const duJeu = Object.fromEntries(Object.entries(REPLIQUES).filter(([cle]) => !cle.startsWith("film.")));
    expect(Object.fromEntries(Object.entries(VOIX).map(([cle, v]) => [cle, v.texte]))).toEqual(duJeu);
  });

  it("reste à l’écran 2 s et 0,35 s par mot, 7 s au plus", () => {
    const banc = enJeu("potager");
    avancerJusqua(banc, () => evenementsDe(banc, "notion").length > 0, 120_000, 50);
    const e = evenementsDe(banc, "notion")[0]!;
    expect(e.texte).toBe(NOTIONS["pousse"]!.texte);
    if (dureeVoixMs("notion.pousse") === null) expect(e.dureeMs).toBe(7000);
    else expect(e.dureeMs).toBeGreaterThan(dureeVoixMs("notion.pousse")!);
  });

  it("à refaire : la liste donne le texte exact de chaque réplique sans voix juste, et rien d’autre", () => {
    const liste = readFileSync(new URL("../../../outils/voix/a-refaire.md", import.meta.url), "utf8");
    const sans = Object.keys(VOIX).filter((cle) => dureeVoixMs(cle) === null).sort();
    const listees = [...liste.matchAll(/^- `([a-z_.]+)` : « (.+?) »/gm)];
    expect(listees.map((m) => m[1]).sort()).toEqual(sans);
    for (const [, cle, texte] of listees) expect(texte, cle).toBe(REPLIQUES[cle!]);
  });
});
