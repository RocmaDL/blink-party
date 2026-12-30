// Garde-fous de la bibliothèque : fiche, exemples, registre à jour, jetons, accessibilité. Chaque échec dit quoi faire.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// Importés dynamiquement : Node exige l’extension, pas TypeScript du projet.
const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
const script = (await importer("../../scripts/composants.mjs")) as {
  chemins: (racine?: string) => Record<"biblio" | "styles", string>;
  perimes: (c?: Record<string, string>) => Promise<{ problemes: string[]; perimes: string[] }>;
  chercher: (composants: unknown[], demande: string) => { nom: string }[];
  lireJetons: (css: string) => Record<string, string>;
};
const design = (await importer("../mini-jeux/design.ts")) as typeof import("../mini-jeux/design");
await importer("./outils/charger-tsx.mjs");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { EXEMPLES } = (await importer("./catalogue.generated.ts")) as typeof import("./catalogue.generated");
const registre = JSON.parse(readFileSync(new URL("./registre.json", import.meta.url), "utf8")) as { composants: { nom: string; classe: string; dossier: string; motsCles: string[] }[] };

const joueurs = [
  { id: "a", pseudo: "Nadia", astre: "comete", couleur: "tomate", connecte: true },
  { id: "b", pseudo: "Théo", astre: "anneau", couleur: "ciel", connecte: true },
  { id: "c", pseudo: "Inès", astre: "croissant", couleur: "mandarine", connecte: false },
] as const;
const contexte = { joueur: { ...joueurs[1] }, joueurs: joueurs.map((j) => ({ ...j })), finA: 20_000, maintenant: () => 0 };
const css = (id: string) => readFileSync(new URL(`./${id}/${id}.css`, import.meta.url), "utf8");
const ids = registre.composants.map((c) => c.classe.replace("bp-", ""));

describe("bibliothèque : registre", () => {
  it("chaque composant a sa fiche, ses variantes décrites et ses exemples ; les fichiers générés sont à jour", async () => {
    const r = await script.perimes();
    const texte = [...r.problemes, ...r.perimes.map((f) => `${f} est périmé`)].join("\n");
    assert.equal(texte, "", `\n${texte}\nCorriger, puis lancer « npm run composants » depuis la racine du dépôt.`);
  });

  it("la recherche trouve un composant par son usage, sans accent", () => {
    assert.equal(script.chercher(registre.composants, "compte a rebours")[0]?.nom, "Minuteur");
    assert.equal(script.chercher(registre.composants, "bouton envoyer")[0]?.nom, "Bouton");
    assert.equal(script.chercher(registre.composants, "réponse envoyée")[0]?.nom, "EcranCentre");
    assert.equal(script.chercher(registre.composants, "zzz").length, 0);
  });

  it("les jetons des iframes sont résolus (aucun var() restant)", () => {
    const jetons = JSON.parse(readFileSync(new URL("./jetons.json", import.meta.url), "utf8")) as Record<string, string>;
    assert.equal(jetons["c-nuit"], "#0E1652");
    assert.equal(jetons["tv-texte"], "46px");
    for (const [nom, valeur] of Object.entries(jetons)) assert.ok(!/var\(--(?!police)/.test(valeur), `${nom} : ${valeur}`);
  });
});

describe("bibliothèque : le contrôle du registre, essayé dans une copie jetable", () => {
  const web = fileURLToPath(new URL("../..", import.meta.url));
  let racine = "";
  const lancer = (...args: string[]) => spawnSync(process.execPath, [join(web, "scripts/composants.mjs"), ...args], { env: { ...process.env, BLINK_RACINE: racine }, encoding: "utf8" });
  before(() => {
    racine = mkdtempSync(join(tmpdir(), "blink-composants-"));
    for (const d of ["src/composants", "src/mini-jeux", "src/styles", "public/mini-jeux/sdk"]) cpSync(join(web, d), join(racine, "apps/web", d), { recursive: true });
    cpSync(join(web, "package.json"), join(racine, "apps/web/package.json"));
    symlinkSync(join(web, "../../node_modules"), join(racine, "node_modules"));
  });
  after(() => rmSync(racine, { recursive: true, force: true }));

  it("un composant neuf est refusé tant qu’il reste des TODO, puis entre au registre", async () => {
    assert.equal(lancer("--nouveau", "jauge-duel").status, 0);
    const { problemes, perimes } = await script.perimes(script.chemins(racine));
    assert.ok(problemes.some((p) => /jauge-duel\/fiche\.ts.*TODO/.test(p)), problemes.join("\n"));
    assert.ok(perimes.some((f) => f.endsWith("registre.json")), "le registre devrait être périmé");
    for (const f of ["JaugeDuel.tsx", "jauge-duel.css", "fiche.ts"]) {
      const chemin = join(racine, "apps/web/src/composants/jauge-duel", f);
      writeFileSync(chemin, readFileSync(chemin, "utf8").replaceAll("TODO", "Fait"));
    }
    const r = lancer();
    assert.equal(r.status, 0, r.stderr);
    assert.match(readFileSync(join(racine, "apps/web/src/composants/REGISTRE.md"), "utf8"), /## JaugeDuel/);
    assert.equal(lancer("--verifier").status, 0);
    assert.equal(lancer("--nouveau", "jauge-duel").status, 1, "un nom déjà pris doit être refusé");
  });

  it("fiche, exemple ou variante manquante : le message dit quoi faire", () => {
    const d = join(racine, "apps/web/src/composants");
    rmSync(join(d, "bouton/exemples.tsx"));
    writeFileSync(join(d, "message/fiche.ts"), readFileSync(join(d, "message/fiche.ts"), "utf8").replace(/^\s*succes:.*\n/m, ""));
    const r = lancer("--verifier");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /composants\/bouton : il manque exemples\.tsx/);
    assert.match(r.stderr, /message\/fiche\.ts : la variante « succes » existe dans le code mais n’est pas décrite/);
  });
});

describe("bibliothèque : styles", () => {
  it("jetons seulement, mouvement en transform et opacity", () => {
    const problemes = ids.flatMap((id) => design.verifierFichier(`src/composants/${id}/${id}.css`, css(id)));
    assert.deepEqual(problemes, [], `\n${design.formater(problemes)}`);
  });

  it("les classes d’un composant commencent par la sienne", () => {
    for (const id of ids) {
      for (const m of css(id).replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.(bp-[\w-]+)/g)) {
        const classe = m[1] as string;
        const connue = ["bp-tele", "bp-tel", "bp-papier"].includes(classe) || ids.some((x) => classe === `bp-${x}` || classe.startsWith(`bp-${x}-`) || classe.startsWith(`bp-${x}_`));
        assert.ok(connue, `${id}.css : « .${classe} » n’appartient à aucun composant. Préfixe attendu : bp-${id}`);
      }
    }
  });

  it("un composant animé s’arrête avec prefers-reduced-motion", () => {
    for (const id of ids) {
      const texte = css(id);
      if (/\banimation\s*:|\btransition\s*:/.test(texte)) assert.ok(/prefers-reduced-motion:\s*reduce/.test(texte), `${id}.css : ajouter « @media (prefers-reduced-motion: reduce) » qui coupe l’animation`);
    }
  });

  it("36 px au moins sur la télé (règles .bp-tele)", () => {
    for (const id of ids) {
      for (const m of css(id).matchAll(/([^{}]*\.bp-tele[^{}]*)\{([^{}]*)\}/g)) {
        for (const t of (m[2] as string).matchAll(/font(?:-size)?\s*:\s*[^;]*?(\d+(?:\.\d+)?)px/g)) assert.ok(Number(t[1]) >= 36, `${id}.css : ${t[1]} px sur la télé, 36 px au moins (var(--tv-min))`);
      }
    }
  });

  it("aucune feuille globale ne redéfinit un composant sans surcharge visible", () => {
    const { styles } = script.chemins();
    for (const f of ["composants.css", "tele.css"]) {
      const texte = readFileSync(`${styles}/${f}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const id of ids) assert.ok(!new RegExp(`(^|[},]\\s*)\\.bp-${id}\\s*[{,]`).test(texte), `src/styles/${f} redéfinit .bp-${id} : modifier src/composants/${id}/${id}.css`);
    }
  });
});

describe("bibliothèque : rendu et accessibilité des exemples", () => {
  for (const { nom, classe } of registre.composants) {
    it(nom, () => {
      for (const e of EXEMPLES[nom] ?? []) {
        const html = renderToStaticMarkup(createElement(e.Rendu, contexte));
        const ou = `${nom}, exemple « ${e.nom} »`;
        const lu = (h: string) => h.replace(/<[^>]*aria-hidden="true"[^>]*>[^<]*/g, "").replace(/<[^>]+>/g, "").trim();
        assert.ok(html.includes(classe), `${ou} : la classe racine ${classe} est absente`);
        for (const m of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
          assert.ok(/aria-label="[^"]+"/.test(m[1] as string) || lu(m[2] as string) !== "", `${ou} : bouton sans nom (texte ou aria-label)`);
          assert.ok(/type="(button|submit)"/.test(m[1] as string), `${ou} : bouton sans type`);
          assert.ok(!/<button\b/.test(m[2] as string), `${ou} : bouton dans un bouton`);
        }
        for (const m of html.matchAll(/<input\b([^>]*)>/g)) {
          const id = /\bid="([^"]+)"/.exec(m[1] as string)?.[1];
          assert.ok(/aria-label="[^"]+"/.test(m[1] as string) || (id && html.includes(`for="${id}"`)), `${ou} : champ sans étiquette`);
        }
        for (const m of html.matchAll(/<img\b([^>]*)>/g)) assert.ok(/\balt="/.test(m[1] as string), `${ou} : image sans alt`);
        for (const m of html.matchAll(/<svg\b([^>]*)>/g)) assert.ok(/aria-hidden="true"|role="img"|aria-label=/.test(m[1] as string), `${ou} : svg ni caché ni nommé`);
        for (const m of html.matchAll(/<\w+\b([^>]*role="(?:progressbar|timer|group|application)"[^>]*)>/g)) assert.ok(/aria-label(?:ledby)?="[^"]+"/.test(m[1] as string), `${ou} : rôle sans nom accessible`);
        const tous = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
        assert.equal(new Set(tous).size, tous.length, `${ou} : identifiants en double`);
      }
    });
  }

  it("aucun dossier de composant hors du registre", () => {
    const dossiers = readdirSync(fileURLToPath(new URL(".", import.meta.url)), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "outils").map((d) => d.name);
    assert.deepEqual(dossiers.sort(), [...ids].sort(), "lancer « npm run composants »");
  });
});
