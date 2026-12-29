// Grand quiz : les données des pays (nombre, unicité, cas particuliers, lien avec la carte et les drapeaux).
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DRAPEAUX_VOISINS } from "../src/mini-jeux/grand-quiz/drapeaux-voisins.js";
import { PAYS } from "../src/mini-jeux/grand-quiz/pays.js";

const atlas = JSON.parse(readFileSync(createRequire(import.meta.url).resolve("world-atlas/countries-110m.json"), "utf8"));
const idsCarte = new Set<string>(atlas.objects.countries.geometries.map((g: { id?: string }) => g.id));
const dossierDrapeaux = fileURLToPath(new URL("../../web/public/mini-jeux/grand-quiz/drapeaux/", import.meta.url));
const iso = PAYS.map((p) => p.iso2);

describe("grand quiz : pays", () => {
  it("197 pays, iso2 en minuscules et uniques, noms uniques", () => {
    expect(PAYS).toHaveLength(197);
    expect(new Set(iso).size).toBe(197);
    expect(iso.every((c) => /^[a-z]{2}$/.test(c))).toBe(true);
    expect(new Set(PAYS.map((p) => p.nom)).size).toBe(197);
  });

  it("cas particuliers : présents, absents, capitales contestées", () => {
    for (const c of ["va", "ps", "xk", "tw"]) expect(iso).toContain(c);
    for (const c of ["gl", "pr"]) expect(iso).not.toContain(c);
    for (const c of ["bo", "za", "il", "ps"]) expect(PAYS.find((p) => p.iso2 === c)?.capitale).toBeNull();
  });

  it("surCarte renvoie à countries-110m, chaque pays a son drapeau, au moins 40 pays connus", () => {
    for (const p of PAYS.filter((q) => q.surCarte)) expect(idsCarte.has(p.numerique), p.nom).toBe(true);
    for (const p of PAYS) expect(existsSync(`${dossierDrapeaux}${p.iso2}.svg`), p.nom).toBe(true);
    expect(PAYS.filter((p) => p.connu).length).toBeGreaterThanOrEqual(40);
  });

  it("groupes de drapeaux voisins : au moins 12 groupes de 3 pays ou plus, tous connus", () => {
    expect(DRAPEAUX_VOISINS.length).toBeGreaterThanOrEqual(12);
    for (const g of DRAPEAUX_VOISINS) {
      expect(g.length).toBeGreaterThanOrEqual(3);
      for (const c of g) expect(iso).toContain(c);
    }
  });
});
