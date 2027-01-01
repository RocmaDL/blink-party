#!/usr/bin/env node
// Vérifie un mini-jeu de bout en bout et rend un bilan, critère par critère, avec quoi corriger.
//
//   npm run verifier-mini-jeu -- <id>             tout : essais, types, écrans dans un navigateur, fiche de qualité
//   npm run verifier-mini-jeu -- <id> --rapide    essais et fiche seulement (quelques secondes)
//   npm run verifier-mini-jeu -- --tous           chaque mini-jeu du registre
//
// Les critères sont dans criteres.json, expliqués dans docs/mini-jeux/normes.md. Sortie : 0 si le jeu est livrable, 1 sinon.
// Variable d’environnement BLINK_RACINE : racine du dépôt (par défaut, celle de ce script).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { verifierFiche } from "./fiche.mjs";
import { lireCriteres } from "./normes.mjs";

const RACINE = resolve(process.env.BLINK_RACINE ?? join(dirname(fileURLToPath(import.meta.url)), "../.."));
const SERVEUR = join(RACINE, "apps/server");
const WEB = join(RACINE, "apps/web");
const DETAILS_MAX = 4;
const CRITERES = lireCriteres();
const USAGE = `Usage :
  npm run verifier-mini-jeu -- <id> [--rapide]
  npm run verifier-mini-jeu -- --tous [--rapide]`;

const lire = (f) => readFileSync(f, "utf8");
const rel = (f) => relative(RACINE, f);
const sansCouleur = (t) => t.replace(/\u001b\[[0-9;]*m/g, "");

// ---------- Les fichiers du jeu ----------

function fichiersDe(id) {
  const web = join(WEB, "src/mini-jeux", id);
  const dans = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? dans(join(d, n)) : [join(d, n)]));
  return {
    module: join(SERVEUR, "src/mini-jeux", `${id}.ts`),
    partage: join(RACINE, "packages/shared/src/mini-jeux", `${id}.ts`),
    essais: join(SERVEUR, "tests", `mini-jeu-${id}.test.ts`),
    web: existsSync(web) ? dans(web).filter((f) => /\.(tsx?|css)$/.test(f)) : [],
  };
}

function restesDuSquelette(f) {
  return [f.module, f.partage, f.essais, ...f.web].filter(existsSync).flatMap((fichier) =>
    lire(fichier)
      .split("\n")
      .flatMap((ligne, i) => (ligne.includes("TODO") ? [`${rel(fichier)}:${i + 1} ${ligne.trim().slice(0, 110)}`] : [])),
  );
}

// ---------- Les essais (vitest) ----------

/** Critère d’un test : le nom entre crochets, ou la suite commune dont il vient. */
function critereDuTest(t) {
  const marque = t.title.match(/^\[([a-z-]+)\]/)?.[1];
  if (marque) return marque;
  if (t.title.includes("DESIGN.md")) return "design";
  return t.ancestorTitles.some((a) => a.startsWith("conformité du mini-jeu")) ? "contrat" : "essais-autres";
}

/** Une ligne par échec : le nom de l’essai, puis la raison. */
function raison(t) {
  const nom = t.title.replace(/^\[[a-z-]+\] /, "");
  if (t.status !== "failed") return `${nom} : essai ignoré (skip ou todo)`;
  const lignes = sansCouleur(t.failureMessages?.[0] ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("at "));
  const texte = lignes.slice(0, 3).join(" ").replace(/^(AssertionError|ErreurPartie|Error): /, "");
  return `${nom} : ${texte.length > 260 ? `${texte.slice(0, 260)}…` : texte}`;
}

function lancerEssais(id, f) {
  if (!existsSync(f.essais)) return { tests: [], panne: `fichier absent : ${rel(f.essais)}` };
  const sortie = join(cache(id), "essais.json");
  rmSync(sortie, { force: true });
  const r = spawnSync("npx", ["vitest", "run", `tests/mini-jeu-${id}.test.ts`, "--reporter=json", `--outputFile=${sortie}`], { cwd: SERVEUR, encoding: "utf8" });
  if (!existsSync(sortie)) return { tests: [], panne: sansCouleur(r.stderr || r.stdout || "vitest ne démarre pas").trim().slice(-600) };
  const suites = JSON.parse(lire(sortie)).testResults;
  const tests = suites.flatMap((s) => s.assertionResults);
  return { tests, panne: tests.length === 0 ? sansCouleur(suites[0]?.message || "aucun essai").trim().slice(0, 900) : null };
}

const cache = (id) => {
  const d = join(RACINE, "node_modules/.cache/blink-mini-jeu", id);
  mkdirSync(d, { recursive: true });
  return d;
};

// ---------- Types, lint, registre ----------

function commande(cwd, cmd, args) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8" });
  if (r.status === 0) return [];
  const lignes = sansCouleur(`${r.stdout ?? ""}\n${r.stderr ?? ""}`).split("\n").map((l) => l.trim()).filter(Boolean);
  return lignes.length > 0 ? lignes : [`${cmd} ${args.join(" ")} : échec sans message`];
}

// ---------- Bilan ----------

async function verifier(id, { rapide }) {
  const f = fichiersDe(id);
  /** @type {Map<string, { etat: "ok" | "echec" | "a-faire" | "saute", details: string[] }>} */
  const bilan = new Map();
  const noter = (critere, details, etat = "echec") => bilan.set(critere, details.length > 0 ? { etat, details } : { etat: "ok", details: [] });
  const captures = join(cache(id), "captures");

  if (!existsSync(f.module)) throw new Error(`mini-jeu inconnu : ${rel(f.module)} n’existe pas. Le créer : npm run nouveau-mini-jeu -- ${id} "<Nom>"`);
  const source = lire(f.module);
  const nom = source.match(/nom: \{ fr: "([^"]+)"/)?.[1] ?? id;
  const borne = (n, defaut) => Number(source.match(new RegExp(`${n}: (\\d+)`))?.[1] ?? defaut);
  const sansReact = !existsSync(join(WEB, "src/mini-jeux", id, "index.tsx"));

  noter("squelette-rempli", restesDuSquelette(f));

  etape(`Essais de « ${nom} »`);
  const { tests, panne } = lancerEssais(id, f);
  for (const c of CRITERES.filter((x) => x.par === "tests")) {
    const siens = tests.filter((t) => critereDuTest(t) === c.id);
    if (panne) noter(c.id, c.id === "module-complet" ? [panne] : ["les essais n’ont pas pu tourner"]);
    else if (siens.length === 0 && c.id === "essais-autres") noter(c.id, []);
    else if (siens.length === 0 && sansReact && c.groupe === "Écrans") noter(c.id, ["jeu sans écran React : à constater à l’œil (fiche, « oeil-captures »)"], "saute");
    else if (siens.length === 0) noter(c.id, [`aucun essai pour ce critère : ${rel(f.essais)} doit appeler verifierMiniJeu`]);
    else noter(c.id, siens.filter((t) => t.status !== "passed").map(raison));
  }

  if (rapide) {
    for (const c of CRITERES.filter((x) => x.par === "navigateur" || x.id === "types")) noter(c.id, ["passé (--rapide)"], "saute");
  } else {
    etape("Types et lint");
    noter("types", [...commande(SERVEUR, "npx", ["tsc", "--noEmit", "-p", "."]), ...commande(WEB, "npx", ["tsc", "--noEmit"]), ...(f.web.length > 0 ? commande(WEB, "npx", ["eslint", `src/mini-jeux/${id}`]) : [])]);
    etape("Écrans dans un navigateur sans fenêtre");
    await ecrans(id, borne("joueursMin", 3), borne("joueursMax", 10), captures, noter);
  }
  noter("bibliotheque", commande(RACINE, process.execPath, ["apps/web/scripts/composants.mjs", "--verifier"]));

  for (const c of CRITERES.filter((x) => x.par === "œil")) noter(c.id, []);
  for (const p of verifierFiche(RACINE, id, CRITERES)) noter(p.critere, [p.detail], "a-faire");
  return { id, nom, bilan, captures: rapide ? null : captures };
}

async function ecrans(id, min, max, sortie, noter) {
  const criteres = CRITERES.filter((c) => c.par === "navigateur");
  const { navigateurDisponible, verifierDansLeNavigateur } = await import("./navigateur.mjs");
  if (!(await navigateurDisponible())) {
    for (const c of criteres) noter(c.id, ["non vérifié : aucun navigateur (npm install, puis npx playwright install chromium)"], "a-faire");
    return;
  }
  rmSync(sortie, { recursive: true, force: true });
  try {
    const { problemes } = await verifierDansLeNavigateur({ racine: RACINE, jeu: id, min, max, sortie });
    for (const c of criteres) noter(c.id, problemes.filter((p) => p.critere === c.id).map((p) => p.detail));
  } catch (e) {
    for (const c of criteres) noter(c.id, [c.id === "console-propre" ? `le parcours s’est arrêté : ${e.message.split("\n")[0]}` : "non vérifié : le parcours s’est arrêté"]);
  }
}

const etape = (texte) => process.stderr.write(`… ${texte}\n`);
const ETIQUETTES = { ok: "ok      ", echec: "ÉCHEC   ", "a-faire": "À FAIRE ", saute: "passé   " };

/** Écrit le bilan ; `true` si le jeu est livrable. */
function ecrire({ id, nom, bilan, captures }) {
  console.log(`\n${nom} (${id})`);
  for (const groupe of new Set(CRITERES.map((c) => c.groupe))) {
    console.log(`\n${groupe}`);
    for (const c of CRITERES.filter((x) => x.groupe === groupe)) {
      const { etat, details } = bilan.get(c.id);
      console.log(`  ${ETIQUETTES[etat]}${c.titre}${etat === "a-faire" || etat === "saute" ? ` : ${details[0]}` : ""}`);
      if (etat !== "echec") continue;
      for (const d of details.slice(0, DETAILS_MAX)) console.log(`            - ${d}`);
      if (details.length > DETAILS_MAX) console.log(`            - et ${details.length - DETAILS_MAX} autres`);
      console.log(`            Corriger : ${c.corriger}`);
    }
  }
  const compte = (e) => [...bilan.values()].filter((b) => b.etat === e).length;
  const [echecs, aFaire, sautes] = [compte("echec"), compte("a-faire"), compte("saute")];
  const s = (n) => (n > 1 ? "s" : "");
  const livrable = echecs + aFaire + sautes === 0;
  console.log(`\nBilan : ${compte("ok")} critères sur ${CRITERES.length}.${echecs ? ` ${echecs} échec${s(echecs)}.` : ""}${aFaire ? ` ${aFaire} à constater par quelqu’un.` : ""}${sautes ? ` ${sautes} non vérifié${s(sautes)}.` : ""} ${livrable ? "Livrable." : "Pas encore livrable."}`);
  if (captures && existsSync(captures)) console.log(`Captures à relire : ${captures}`);
  if (!livrable) console.log("Critères expliqués : docs/mini-jeux/normes.md");
  return livrable;
}

const args = process.argv.slice(2);
const rapide = args.includes("--rapide");
const reste = args.filter((a) => a !== "--rapide");
if (reste.length !== 1 || (reste[0].startsWith("-") && reste[0] !== "--tous")) {
  console.log(USAGE);
  process.exit(1);
}
const ids = reste[0] === "--tous" ? [...lire(join(SERVEUR, "src/mini-jeux/index.ts")).matchAll(/^import \{ \w+ \} from "\.\/([a-z0-9-]+)\.js";$/gm)].map((m) => m[1]).filter((id) => existsSync(join(RACINE, "packages/shared/src/mini-jeux", `${id}.ts`))) : reste;
try {
  const bilans = [];
  for (const id of ids) bilans.push(await verifier(id, { rapide }));
  const livrables = bilans.map(ecrire);
  process.exit(livrables.every(Boolean) ? 0 : 1);
} catch (e) {
  console.error(`Erreur : ${e.message}`);
  process.exit(1);
}
