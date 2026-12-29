// Assemble le moteur et les scènes (TypeScript, React et dessins du jeu), puis lance moteur/film.tsx avec les mêmes arguments.
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url)), racine = join(ici, "../../.."), cache = join(homedir(), ".cache/blinkparty-films");
process.env.BLINK_RACINE = racine;
process.env.UV_THREADPOOL_SIZE ??= "4";
process.env.NODE_ENV = "production";
mkdirSync(cache, { recursive: true });
const jetons = {};
for (const f of ["apps/web/src/styles/tokens.css", "direction-artistique/system/tokens.css"].map((x) => join(racine, x)).filter(existsSync)) for (const [, nom, v] of readFileSync(f, "utf8").matchAll(/(--[\w-]+):\s*([^;]+);/g)) jetons[nom] ??= v.trim();
const sortie = join(cache, `moteur-${process.pid}.mjs`);
await build({
  entryPoints: [join(ici, "film.tsx")], outfile: sortie, bundle: true, platform: "node", format: "esm", jsx: "automatic", logLevel: "error", sourcemap: "inline", sourcesContent: false,
  loader: { ".css": "empty" }, define: { "process.env.NODE_ENV": '"production"' }, tsconfigRaw: { compilerOptions: { jsx: "react-jsx" } },
  alias: { "@serveur": join(racine, "apps/server/src") },
  // Les couleurs du projet arrivent par un module : les scènes s’en servent dès leur chargement.
  // sharp a un binaire : il se charge depuis le dépôt.
  plugins: [{ name: "sharp", setup(b) { b.onResolve({ filter: /^sharp$/ }, () => ({ path: pathToFileURL(join(racine, "node_modules/sharp/dist/index.mjs")).href, external: true })); } },
    { name: "jetons", setup(b) { b.onResolve({ filter: /^jetons$/ }, () => ({ path: "jetons", namespace: "jetons" })); b.onLoad({ filter: /.*/, namespace: "jetons" }, () => ({ contents: JSON.stringify(jetons), loader: "json" })); } }],
  banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' },
});
try { await import(pathToFileURL(sortie).href); } finally { const { rmSync } = await import("node:fs"); rmSync(sortie, { force: true }); }
