// Génère src/da/svg.generated.ts à partir de public/da (pions en ligne : la couleur passe par currentColor).
import { readFileSync, writeFileSync } from "node:fs";
const astres = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee", "soucoupe", "ballon"];
const pions = {};
for (const a of astres) {
  pions[a] = readFileSync(`public/da/pion-${a}.svg`, "utf8").replace(/<title>.*?<\/title>/, "").replace(/ role="img"/, ' aria-hidden="true"').trim();
}
const blink = readFileSync("public/da/blink-anime.svg", "utf8");
const blinkInterieur = blink.match(/<g class="bk">[\s\S]*<\/g>(?=<\/svg>)/)?.[0] ?? "";
const sortie = `// Fichier généré par scripts/generer-svg.mjs : ne pas modifier à la main.\nexport const PIONS_SVG: Record<string, string> = ${JSON.stringify(pions, null, 1)};\nexport const BLINK_SVG = ${JSON.stringify(blinkInterieur)};\n`;
writeFileSync("src/da/svg.generated.ts", sortie);
console.log("ok", Object.keys(pions).length, blinkInterieur.length);
