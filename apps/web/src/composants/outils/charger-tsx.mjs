// Pour les tests seulement : laisse Node importer des .tsx, des .css (vides), des .json et des chemins sans extension, comme Next.js.
// Aucune dépendance ajoutée : TypeScript, déjà présent, transforme le JSX.
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const SUFFIXES = [".tsx", ".ts", "/index.tsx", "/index.ts"];
const estFichier = (f) => existsSync(f) && statSync(f).isFile();

registerHooks({
  resolve(adresse, contexte, suite) {
    // Next.js accepte `next/link` ; Node demande le fichier.
    if (/^next\/[a-z-]+$/.test(adresse)) return suite(`${adresse}.js`, contexte);
    if (/^\.{1,2}\//.test(adresse) && contexte.parentURL?.startsWith("file:")) {
      const base = fileURLToPath(new URL(adresse, contexte.parentURL));
      if (!estFichier(base)) {
        // @blink/shared écrit ses imports à la manière de TypeScript (`./x.js` pour x.ts).
        const sansJs = base.replace(/\.js$/, "");
        const trouve = SUFFIXES.map((s) => sansJs + s).find(estFichier);
        if (trouve) return { url: pathToFileURL(trouve).href, shortCircuit: true };
      }
    }
    return suite(adresse, contexte);
  },
  load(url, contexte, suite) {
    if (url.endsWith(".css")) return { format: "module", source: "", shortCircuit: true };
    if (url.endsWith(".json") && contexte.importAttributes?.type !== "json") return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")}`, shortCircuit: true };
    if (url.startsWith("file:") && !url.includes("/node_modules/") && /\.tsx$/.test(url)) {
      const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), {
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: false },
      });
      return { format: "module", source: outputText, shortCircuit: true };
    }
    return suite(url, contexte);
  },
});
