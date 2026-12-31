#!/usr/bin/env node
// Les personnages de la roue des mini-jeux, dessinés une seule fois (`src/tele/PersonnageJeu.tsx`), pour le plateau 3D : il en
// fait des découpes de bois. Couleurs écrites en clair, car Godot ne lit pas les variables CSS.
//
//   npm run personnages                  réécrit apps/plateau-godot/donnees/personnages.json
//   npm run personnages -- --verifier    échoue s’il est périmé (utilisé par les essais)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

await import("../src/composants/outils/charger-tsx.mjs");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { JEUX_DESSINES, PersonnageJeu, teinteJeu } = await import("../src/tele/PersonnageJeu.tsx");

export const SORTIE = fileURLToPath(new URL("../../plateau-godot/donnees/personnages.json", import.meta.url));

const jetons = new Map(
  [...readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8").matchAll(/^\s*(--[a-z-]+):\s*([^;]+);/gm)].map(([, nom, valeur]) => [nom, valeur.trim()]).reverse(),
);
/** Remplace les `var(--…)` par leur couleur, jusqu’au bout. */
function enClair(texte) {
  const suite = texte.replace(/var\((--[a-z-]+)\)/g, (_, nom) => {
    const valeur = jetons.get(nom);
    if (!valeur) throw new Error(`Couleur inconnue : ${nom}`);
    return valeur;
  });
  return suite === texte ? texte : enClair(suite);
}

export function personnages() {
  const un = (id) => ({
    teinte: enClair(teinteJeu(id)),
    svg: enClair(renderToStaticMarkup(createElement(PersonnageJeu, { id })))
      .replace(/ (class|aria-hidden)="[^"]*"/g, "")
      .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="212" height="212" '),
  });
  const jeux = Object.fromEntries([...JEUX_DESSINES, ""].map((id) => [id, un(id)]));
  // Mira, au milieu de la roue. Sa teinte est celle de sa couronne, dans mira.svg.
  jeux.mira = { teinte: "#FFE9A8", svg: readFileSync(new URL("../public/da/mira.svg", import.meta.url), "utf8").replace(/ class="[^"]*"|<title>.*?<\/title>/g, "").trim() };
  return `${JSON.stringify(jeux, null, 1)}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const voulu = personnages();
  if (!process.argv.includes("--verifier")) {
    writeFileSync(SORTIE, voulu);
    console.log(`${SORTIE} : ${voulu.length} caractères`);
  } else if (readFileSync(SORTIE, "utf8") !== voulu) {
    console.error("personnages.json est périmé : npm run personnages");
    process.exit(1);
  }
}
