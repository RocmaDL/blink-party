// Générateur de mini-jeu, essayé dans une copie jetable du dépôt : création, registre, règles de design, retrait, et
// vérification du squelette (refusé tant qu’il n’est pas rempli, mais juste partout ailleurs).
// Lancé par « npm run test -w @blink/web ».
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const DEPOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(DEPOT, "scripts/nouveau-mini-jeu.mjs");
const COPIES = [
  "apps/server/src",
  "apps/server/tests",
  "apps/server/package.json",
  "apps/server/tsconfig.json",
  "apps/server/vitest.config.ts",
  "packages/shared",
  "apps/web/src",
  "apps/web/scripts",
  "apps/web/package.json",
  "apps/web/tsconfig.json",
  "apps/web/public/mini-jeux/sdk",
  "docs/mini-jeux",
  "scripts/mini-jeu",
  "tsconfig.base.json",
];
const FICHE = "docs/mini-jeux/fiches/tape-taupe.md";
let racine;
const lire = (f) => readFileSync(join(racine, f), "utf8");
const lancer = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { env: { ...process.env, BLINK_RACINE: racine }, encoding: "utf8" });
const jeux = () => new Set(JSON.parse(lire("apps/web/src/composants/registre.json")).composants.flatMap((c) => c.miniJeux));

describe("générateur de mini-jeu", () => {
  before(() => {
    // Le vrai chemin : sur un Mac, le dossier temporaire est un lien, et composants.mjs croirait qu’on l’importe.
    racine = realpathSync(mkdtempSync(join(tmpdir(), "blink-generateur-")));
    for (const f of COPIES) if (existsSync(join(DEPOT, f))) cpSync(join(DEPOT, f), join(racine, f), { recursive: true, filter: (x) => !x.endsWith("/node_modules") });
    // Les mêmes paquets, sauf @blink/* : ils doivent venir de la copie, où le générateur ajoute ses types.
    const paquets = join(racine, "node_modules");
    mkdirSync(join(paquets, "@blink"), { recursive: true });
    for (const n of readdirSync(join(DEPOT, "node_modules"))) if (n !== "@blink" && n !== ".cache") symlinkSync(join(DEPOT, "node_modules", n), join(paquets, n));
    for (const [nom, d] of [["shared", "packages/shared"], ["server", "apps/server"], ["web", "apps/web"]]) symlinkSync(join(racine, d), join(paquets, "@blink", nom));
  });
  after(() => rmSync(racine, { recursive: true, force: true }));

  it("crée un jeu bâti sur la bibliothèque, rappelle la règle, puis le retire sans laisser de trace", async () => {
    const suivis = ["apps/server/src/mini-jeux/index.ts", "packages/shared/src/index.ts", "apps/web/src/mini-jeux/index.ts", "apps/web/src/composants/registre.json"];
    const avant = suivis.map(lire);

    const r = lancer("tape-taupe", "Tape-taupe");
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stderr, "");
    for (const attendu of ["composants -- --chercher", "composants -- --nouveau", "Minuteur", "ListeJoueurs", "docs/mini-jeux/normes.md", "npm run verifier-mini-jeu -- tape-taupe", FICHE]) assert.ok(r.stdout.includes(attendu), `la sortie ne parle pas de « ${attendu} »`);
    assert.ok(jeux().has("tape-taupe"), "le registre des composants ne connaît pas le nouveau jeu");

    const ecrans = lire("apps/web/src/mini-jeux/tape-taupe/index.tsx");
    assert.match(ecrans, /from "\.\.\/\.\.\/composants"/);
    // `sr-only` est la seule classe permise : le squelette ne se dessine qu’avec la bibliothèque.
    assert.doesNotMatch(ecrans, /__[A-Z]+__|className=(?!"sr-only")|style=|<button|<input/);
    assert.match(ecrans, /sol: "/, "le jeu naît sans sol à la télé");

    const { verifierDossier, formater } = await import(new URL("../apps/web/src/mini-jeux/design.ts", import.meta.url).href);
    const problemes = verifierDossier(join(racine, "apps/web/src/mini-jeux"));
    assert.deepEqual(problemes, [], `\n${formater(problemes)}`);

    const s = lancer("--supprimer", "tape-taupe");
    assert.equal(s.status, 0, s.stderr);
    assert.deepEqual(suivis.map(lire), avant);
    assert.equal(existsSync(join(racine, FICHE)), false, "la fiche vide est restée");
  });

  it("le squelette non rempli est refusé pour ses TODO et sa fiche, et pour rien d’autre", () => {
    assert.equal(lancer("tape-taupe", "Tape-taupe").status, 0);
    const r = spawnSync(process.execPath, [join(racine, "scripts/mini-jeu/verifier.mjs"), "tape-taupe", "--rapide"], { env: { ...process.env, BLINK_RACINE: racine }, encoding: "utf8" });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    const lignes = r.stdout.split("\n");
    const echecs = lignes.filter((l) => l.startsWith("  ÉCHEC")).map((l) => l.replace("  ÉCHEC", "").trim());
    assert.deepEqual(echecs, ["Plus rien du squelette"], r.stdout);
    assert.match(r.stdout, /apps\/server\/src\/mini-jeux\/tape-taupe\.ts:\d+ .*TODO/);
    const { criteres } = JSON.parse(lire("scripts/mini-jeu/criteres.json"));
    assert.equal(lignes.filter((l) => l.startsWith("  À FAIRE")).length, criteres.filter((c) => c.par === "œil").length);
    assert.match(r.stdout, /Pas encore livrable/);

    // Une fiche où quelqu’un a écrit survit au retrait du jeu.
    writeFileSync(join(racine, FICHE), lire(FICHE).replace("À REMPLIR | À REMPLIR", "Essayé à quatre : la règle a été comprise d’emblée. | 22/12/2026"));
    const s = lancer("--supprimer", "tape-taupe");
    assert.equal(s.status, 0, s.stderr);
    assert.ok(existsSync(join(racine, FICHE)));
    rmSync(join(racine, FICHE));
  });

  it("un critère à l’œil demande un vrai constat, daté", async () => {
    const { nouvelleFiche, verifierFiche } = await import(new URL("./mini-jeu/fiche.mjs", import.meta.url).href);
    const essai = (constat, date) => {
      writeFileSync(join(racine, FICHE), nouvelleFiche("Tape-taupe").replace("À REMPLIR | À REMPLIR", `${constat} | ${date}`));
      return verifierFiche(racine, "tape-taupe").filter((p) => p.critere === "oeil-captures").length;
    };
    assert.equal(essai("ok", "22/12/2026"), 1);
    assert.equal(essai("Les vingt captures relues, rien à redire.", "hier"), 1);
    assert.equal(essai("Les vingt captures relues, rien à redire.", "22/12/2026"), 0);
    rmSync(join(racine, FICHE));
    assert.ok(verifierFiche(racine, "tape-taupe").every((p) => p.detail.startsWith("fiche absente")));
  });

  it("refuse un identifiant invalide ou déjà pris, sans rien écrire", () => {
    const avant = lire("apps/web/src/mini-jeux/index.ts");
    assert.equal(lancer("Tape Taupe", "x").status, 1);
    const pris = lancer("compte-juste", "Compte juste");
    assert.equal(pris.status, 1);
    assert.match(pris.stderr, /déjà/);
    assert.equal(lire("apps/web/src/mini-jeux/index.ts"), avant);
  });
});
