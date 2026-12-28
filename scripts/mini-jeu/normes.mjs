#!/usr/bin/env node
// Écrit dans docs/mini-jeux/normes.md le tableau des critères, tiré de criteres.json (la seule source).
//   node scripts/mini-jeu/normes.mjs
// Un test (apps/server/tests/normes-mini-jeux.test.ts) échoue quand le document n’est plus à jour.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "../..");
const DOCUMENT = join(RACINE, "docs/mini-jeux/normes.md");
const DEBUT = "<!-- criteres-debut (tableau écrit par node scripts/mini-jeu/normes.mjs) -->";
const FIN = "<!-- criteres-fin -->";
const PAR = { tests: "Tests", navigateur: "Navigateur", commande: "Commande", œil: "Œil" };

export const lireCriteres = () => JSON.parse(readFileSync(join(RACINE, "scripts/mini-jeu/criteres.json"), "utf8")).criteres;

/** Le document avec son tableau à jour. */
export function normesAJour(texte = readFileSync(DOCUMENT, "utf8"), criteres = lireCriteres()) {
  const [avant, reste] = texte.split(DEBUT);
  const apres = reste?.split(FIN)[1];
  if (apres === undefined) throw new Error("docs/mini-jeux/normes.md : repères du tableau introuvables");
  const groupes = [...new Set(criteres.map((c) => c.groupe))];
  const tableau = groupes.flatMap((g) => [
    `### ${g}`,
    "",
    "| Critère | Règle | Vérifié par | Comment |",
    "| --- | --- | --- | --- |",
    ...criteres.filter((c) => c.groupe === g).map((c) => `| **${c.titre}**<br>\`${c.id}\` | ${c.regle} | ${PAR[c.par]} | ${c.comment} |`),
    "",
  ]);
  return `${avant}${DEBUT}\n\n${tableau.join("\n")}\n${FIN}${apres}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  writeFileSync(DOCUMENT, normesAJour());
  console.log("docs/mini-jeux/normes.md à jour.");
}
