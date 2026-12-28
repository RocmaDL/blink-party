// Les mesures d’écran (scripts/mini-jeu/mesures-page.js), essayées sur des pages volontairement ratées : chaque défaut doit
// être vu sous le bon critère, et une page juste ne doit rien signaler. Sauté si aucun navigateur n’est installé.
// Lancé par « npm run test -w @blink/web ».
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { navigateurDisponible } from "./mini-jeu/navigateur.mjs";

const MESURES = fileURLToPath(new URL("./mini-jeu/mesures-page.js", import.meta.url));
const TAILLES = { tele: { width: 1920, height: 1080 }, telephone: { width: 375, height: 547 } };
const STYLE = "*{margin:0;box-sizing:border-box;font-family:sans-serif}body{width:100vw;height:100vh;overflow:hidden}button{position:absolute;width:100px;height:60px;font-size:16px}p{position:absolute;white-space:nowrap}@keyframes tourne{to{transform:rotate(1turn)}}@keyframes grossit{to{width:300px}}";

const texteTele = (style, texte = "Une phrase lisible") => `<p style="left:200px;top:200px;font-size:40px;${style}">${texte}</p>`;
const texteTel = (style, texte = "Une phrase") => `<p style="left:20px;top:20px;font-size:16px;${style}">${texte}</p>`;
const bouton = (style, nom = "Envoyer") => `<button style="left:20px;top:100px;${style}">${nom}</button>`;

/** Un clavier maison : des touches de `l` × `h` px, côte à côte, posées tous les `pas` px. */
const clavier = (l, h, { pas = l, marque = "data-clavier-maison", mots = "AZERTYUIOP" } = {}) =>
  `<div ${marque}>${[...mots].map((c, i) => `<button style="left:${i * pas}px;top:200px;width:${l}px;height:${h}px;padding:0">${c}</button>`).join("")}</div>`;

const JUSTES = [
  ["clavier maison, touches de 36 × 60 px sans trou", "telephone", clavier(36, 60), {}],
  ["télé", "tele", texteTele("") + texteTele("top:300px"), {}],
  ["téléphone", "telephone", texteTel("") + bouton("") + bouton("left:128px", "Passer"), {}],
  ["animation légère", "telephone", texteTel("top:300px;animation:tourne 1s infinite"), {}],
];

/** [défaut, surface, page, options, critère attendu, mot attendu dans l’explication] */
const DEFAUTS = [
  ["un texte de 30 px à la télé", "tele", texteTele("font-size:30px"), {}, "texte-tele", "30 px"],
  ["un texte réduit par une échelle", "tele", texteTele("transform:scale(0.5)"), {}, "texte-tele", "20 px"],
  ["un texte de 12 px au téléphone", "telephone", texteTel("font-size:12px"), {}, "texte-telephone", "12 px"],
  ["un texte au bord de la télé", "tele", texteTele("left:20px"), {}, "zone-sure", "zone sûre"],
  ["des résultats qui remontent sur le titre", "tele", `<div class="hote-jeu__zone" style="position:absolute;left:96px;top:150px;width:1728px;height:876px">${texteTele("top:-40px")}</div>`, { resultats: true }, "zone-sure", "sous le titre"],
  ["un texte rogné par son cadre", "tele", `<div style="position:absolute;left:200px;top:200px;width:150px;height:60px;overflow:hidden">${texteTele("left:0;top:0")}</div>`, {}, "rien-coupe", "coupé"],
  ["un pseudo fini par des points", "telephone", texteTel("width:50px;overflow:hidden;text-overflow:ellipsis", "Bartholomeus"), {}, "rien-coupe", ""],
  ["un texte sous un panneau", "tele", `${texteTele("")}<div style="position:absolute;left:100px;top:150px;width:900px;height:200px;background:#000"></div>`, {}, "rien-coupe", "caché par"],
  ["deux textes l’un sur l’autre", "tele", texteTele("") + texteTele("left:240px;top:210px", "Une autre phrase"), {}, "rien-coupe", "se chevauchent"],
  ["un bouton de 40 px", "telephone", bouton("height:40px"), {}, "cibles-48", "40 px"],
  ["deux boutons à 2 px", "telephone", bouton("") + bouton("left:122px", "Passer"), {}, "cibles-48", "à 2 px"],
  ["un bouton ordinaire de 36 px de large", "telephone", bouton("width:36px;height:71px;padding:0", "A"), {}, "cibles-48", "36 × 71 px (48 × 48"],
  ["les mêmes touches sans la marque du clavier maison", "telephone", clavier(36, 60, { marque: "" }), {}, "cibles-48", "(48 × 48"],
  ["un clavier maison aux touches de 35 px", "telephone", clavier(35, 60), {}, "cibles-48", "(36 × 60"],
  ["un clavier maison aux touches trop basses", "telephone", clavier(36, 52), {}, "cibles-48", "(36 × 60"],
  ["un clavier maison avec un trou entre les touches", "telephone", clavier(36, 60, { pas: 40, mots: "AZERTY" }), {}, "cibles-48", "(48 × 48"],
  ["un bouton de 36 px à côté d’un clavier maison", "telephone", clavier(36, 60) + bouton("width:36px;padding:0", "A"), {}, "cibles-48", "(48 × 48"],
  ["un bouton hors de l’écran", "telephone", bouton("top:500px"), {}, "telephone-sans-defilement", "dépasse"],
  ["une liste à faire défiler", "telephone", `<div style="height:300px;overflow-y:auto"><div style="height:700px"></div></div>`, {}, "telephone-sans-defilement", "400 px de trop"],
  ["un bouton sous le clavier", "telephone", bouton("top:500px"), { clavier: true }, "clavier-ouvert", "clavier"],
  ["une largeur animée", "telephone", texteTel("animation:grossit 5s infinite"), {}, "animations-legeres", "width"],
  ["une animation sans fin malgré le réglage", "telephone", texteTel("top:300px;animation:tourne 1s infinite"), { reduites: true }, "animations-reduites", "tourne"],
  ["une image absente", "tele", `<img src="data:image/png;base64,AAAA" style="position:absolute;left:300px;top:300px;width:200px;height:200px">`, {}, "contenu-externe", "image"],
];

const disponible = await navigateurDisponible();

describe("mesures d’écran d’un mini-jeu", { skip: disponible ? false : "aucun navigateur installé (npx playwright install chromium)" }, () => {
  let navigateur;
  before(async () => {
    const { chromium } = await import("../tests/e2e/outils.mjs");
    navigateur = await chromium.launch({ args: ["--mute-audio"] });
  });
  after(() => navigateur?.close());

  async function mesurer(surface, corps, options) {
    const page = await navigateur.newPage({ viewport: TAILLES[surface] });
    try {
      await page.setContent(`<!doctype html><style>${STYLE}</style><body><div id="racine">${corps}</div></body>`);
      await page.addScriptTag({ path: MESURES });
      await page.waitForTimeout(50);
      return (await page.evaluate((o) => window.mesurerEcran(o), { surface, ...options })).problemes;
    } finally {
      await page.close();
    }
  }

  for (const [nom, surface, corps, options] of JUSTES) {
    it(`ne signale rien sur une page juste : ${nom}`, async () => assert.deepEqual(await mesurer(surface, corps, options), []));
  }
  for (const [nom, surface, corps, options, critere, mot] of DEFAUTS) {
    it(`voit ${nom} (${critere})`, async () => {
      const problemes = await mesurer(surface, corps, options);
      assert.deepEqual([...new Set(problemes.map((p) => p.critere))], [critere], JSON.stringify(problemes));
      assert.ok(problemes.some((p) => p.detail.includes(mot)), JSON.stringify(problemes));
    });
  }
});
