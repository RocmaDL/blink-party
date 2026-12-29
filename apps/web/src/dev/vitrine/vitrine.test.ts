// Vitrine (/dev/vitrine) : chaque asset, jeton et icône visible par les joueurs a sa fiche, et chaque fiche a encore
// son élément. Règle : DESIGN.md, « Vitrine ». Le message dit quoi ajouter ou retirer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../../composants/outils/charger-tsx.mjs");
const { FICHES, ficheDe } = (await importer("./fiches.ts")) as typeof import("./fiches");
const { inventaire, lireJetons, contraste, familleScenario, AUTRES_ECRANS } = (await importer("./inventaire.ts")) as typeof import("./inventaire");
const { NOMS_ICONES } = (await importer("../../composants/icone/Icone.tsx")) as typeof import("../../composants/icone/Icone");

const racine = fileURLToPath(new URL("../../../../../", import.meta.url));
const fichiers = inventaire(racine);
const jetons = lireJetons(readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8"));
const liste = (titre: string, elements: string[]) => (elements.length ? `\n${titre} (${elements.length}) :\n  ${elements.join("\n  ")}\n` : "");
const FICHIER_FICHES = "apps/web/src/dev/vitrine/fiches.ts";

describe("vitrine : fiches", () => {
  it("l’inventaire trouve les familles d’assets attendues", () => {
    for (const section of ["icones", "objets", "modeles", "images", "sons"]) assert.ok(fichiers.some((f) => f.section === section), `aucun fichier dans la section ${section} : un dossier de SOURCES a bougé`);
    assert.ok(jetons.length > 50, "tokens.css n’a pas été lu");
  });

  it("chaque asset, jeton et icône a sa fiche", () => {
    const sansFiche = [
      ...fichiers.filter((f) => !ficheDe(f.chemin)).map((f) => f.chemin),
      ...jetons.filter((j) => !FICHES[j.nom]?.role).map((j) => j.nom),
      ...NOMS_ICONES.filter((n) => !FICHES[`icone:${n}`]?.role).map((n) => `icone:${n}`),
    ];
    const sons = sansFiche.filter((c) => c.startsWith("apps/web/public/son/"));
    const autres = sansFiche.filter((c) => !sons.includes(c));
    assert.equal(
      sansFiche.length,
      0,
      liste(`Sans fiche : ajouter une entrée (nom, rôle, où le joueur le voit) dans ${FICHIER_FICHES}`, autres) +
        liste("Sons sans fiche : ajouter leur entrée, avec « usage », dans apps/web/public/son/manifeste.json", sons),
    );
  });

  it("chaque fiche a encore son élément", () => {
    const chemins = new Set(fichiers.map((f) => f.chemin));
    const copies = new Map(fichiers.flatMap((f) => f.copies.map((c) => [c, f.chemin] as const)));
    const noms = new Set([...jetons.map((j) => j.nom), ...NOMS_ICONES.map((n) => `icone:${n}`)]);
    const orphelines = Object.keys(FICHES)
      .filter((cle) => !chemins.has(cle) && !noms.has(cle))
      .map((cle) => (copies.has(cle) ? `${cle} (copie identique de ${copies.get(cle)} : la fiche va sur ce dernier)` : cle));
    assert.equal(orphelines.length, 0, liste(`Fiches sans élément (fichier supprimé ou renommé, jeton ou icône retiré) : les retirer de ${FICHIER_FICHES}`, orphelines));
  });

  it("calcule les contrastes comme DESIGN.md et range les écrans", () => {
    assert.equal(contraste("#FFF3D6", "#14206E")?.toFixed(2), "13.03");
    assert.equal(contraste("var(--x)", "#14206E"), null);
    assert.equal(familleScenario("tel-pari-gagne"), "Paris sur le dé");
    assert.equal(familleScenario("tele-sauter-intro"), "Mini-jeu : Ça va sauter");
    assert.equal(familleScenario("tel-inconnu"), AUTRES_ECRANS);
  });
});
