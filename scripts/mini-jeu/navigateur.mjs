// Vérifie les écrans d’un mini-jeu dans un vrai navigateur, sans fenêtre et sans son : la télé à trois et à dix joueurs,
// le téléphone aux tailles qui posent problème, le réseau coupé, les animations réduites, le clavier ouvert.
// Rien à lancer avant : la page (apps/web/src/dev/BancEcrans.tsx) est assemblée ici et servie sur un port libre.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".json": "application/json", ".ogg": "audio/ogg" };

/**
 * Tailles de téléphone, en px CSS : ce qui reste au jeu quand Safari ou Chrome montre ses barres. Source :
 * apps/web/src/styles/telephone.css (iPhone SE 375 × 547) et les plans du téléphone (Android 360 × 640).
 */
const TELEPHONES = [
  { nom: "iphone-se", width: 375, height: 547, reseau: false, reduites: false },
  { nom: "android-etroit", width: 360, height: 640, reseau: true, reduites: true },
];
/** Clavier d’iPhone avec sa barre de suggestions. Valeur usuelle, non mesurée ici : l’essai sur un vrai téléphone reste à faire. */
const CLAVIER_PX = 260;
/** Le contenu occupe au moins les deux tiers de la hauteur et de la largeur : au plus un tiers de vide autour. */
const REMPLISSAGE = 2 / 3;
/** Une question est revue après ce délai : la vidéo est lancée, ou son repli est affiché. */
const SUITE_MS = 10_000;

async function assembler(racine) {
  const esbuild = createRequire(join(racine, "apps/server/package.json"))("esbuild");
  const styles = ["polices", "tokens", "composants", "mouvement", "globals", "tele", "telephone"].map((f) => `import "../styles/${f}.css";`).join("\n");
  const r = await esbuild.build({
    stdin: { contents: `${styles}\nimport { ouvrirBancEcrans } from "./BancEcrans";\nouvrirBancEcrans(document.getElementById("racine"));`, resolveDir: join(racine, "apps/web/src/dev"), loader: "tsx" },
    bundle: true,
    write: false,
    outdir: "/banc",
    entryNames: "banc",
    format: "iife",
    platform: "browser",
    target: "es2022",
    jsx: "automatic",
    tsconfig: join(racine, "apps/web/tsconfig.json"),
    loader: { ".woff2": "dataurl", ".svg": "dataurl" },
    external: ["/da/*", "/objets/*", "/son/*", "/sons/*"],
    define: { "process.env.NODE_ENV": '"development"', "process.env": "{}" },
    logLevel: "silent",
  });
  const sortie = Object.fromEntries(r.outputFiles.map((f) => [extname(f.path), f.text]));
  return { js: sortie[".js"], css: sortie[".css"] ?? "" };
}

/** Sert la page assemblée et les fichiers publics du site, en local seulement. */
async function servir(racine, page) {
  const publics = join(racine, "apps/web/public");
  const html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="/banc.css"></head><body><div id="racine"></div><script src="/banc.js"></script></body></html>';
  const fixes = { "/": [html, ".html"], "/banc.js": [page.js, ".js"], "/banc.css": [page.css, ".css"] };
  const serveur = createServer(async (req, res) => {
    const chemin = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const fixe = fixes[chemin];
    const fichier = normalize(join(publics, chemin));
    try {
      if (!fixe && !fichier.startsWith(publics)) throw new Error("hors du dossier public");
      const [corps, type] = fixe ?? [await readFile(fichier), extname(fichier)];
      res.writeHead(200, { "content-type": TYPES[type] ?? "application/octet-stream" }).end(corps);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  return { adresse: `http://127.0.0.1:${serveur.address().port}`, fermer: () => new Promise((ok) => serveur.close(ok)) };
}

/** Une seconde de silence (WAV 8 kHz, 8 bits) : un extrait « servi » sans le moindre bruit ni appel réseau. */
function silence() {
  const n = 8000 * 30;
  const b = Buffer.alloc(44 + n, 128);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write("data", 36);
  b.writeUInt32LE(n, 40);
  return b;
}

/** Page intégrée factice : une vidéo « qui se lit », et qui le dit comme le lecteur YouTube (`enablejsapi=1`). */
const LECTEUR_FACTICE = `<!doctype html><body style="margin:0;height:100vh;background:linear-gradient(#5a7,#247)"><script>
let t=0;addEventListener("message",e=>{if(String(e.data).includes('"listening"')&&!t){t=1;setInterval(()=>parent.postMessage(JSON.stringify({event:"infoDelivery",info:{playerState:1,currentTime:t++}}),"*"),250)}})
</script></body>`;

/** Réseau extérieur : contenus factices, ou tout coupé. Rend la liste de ce que le jeu a demandé. */
async function reseau(page, adresse, ouvert) {
  const demandes = new Set();
  await page.route((url) => url.origin !== adresse && /^https?:/.test(url.protocol), async (route) => {
    const type = route.request().resourceType();
    demandes.add(type);
    if (!ouvert) return route.abort("internetdisconnected");
    if (type === "document") return route.fulfill({ contentType: "text/html", body: LECTEUR_FACTICE });
    if (type === "media") return route.fulfill({ contentType: "audio/wav", body: silence() });
    if (type === "image") return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#579"/></svg>' });
    return route.abort();
  });
  return demandes;
}

/** Avance la partie jusqu’à un écran pas encore vu, et rend son nom (`null` : la partie est finie). */
function prochainEcran({ vus, suiteMs }) {
  const banc = window.bancEcrans;
  let depuis = 0;
  let courante = banc.etape();
  for (let t = 0; t < 900_000; t += 250) {
    const etape = banc.etape();
    if (etape !== courante) [courante, depuis] = [etape, 0];
    if (etape.startsWith("termine")) return null;
    if (!vus.includes(etape)) return etape;
    if (etape.startsWith("jeu") && depuis >= suiteMs && !vus.includes(`${etape} (suite)`)) return `${etape} (suite)`;
    banc.avancer(250);
    depuis += 250;
  }
  return null;
}

/**
 * Parcourt une partie sur un écran et mesure chaque étape. `problemes` : liste de { critere, detail, ecran }.
 * @returns {Promise<{ problemes: object[], ecrans: string[], demandes: Set<string>, repliEnQuestion: boolean, remplissages: object[] }>}
 */
async function parcourir(navigateur, adresse, options, sortie) {
  const { jeu, cible, joueurs, ouvert, reduites, taille, nom } = options;
  const contexte = await navigateur.newContext({ viewport: taille, reducedMotion: reduites ? "reduce" : "no-preference", hasTouch: cible === "telephone", isMobile: cible === "telephone", locale: "fr-FR" });
  const page = await contexte.newPage();
  const problemes = [];
  const ajouter = (ecran, liste) => problemes.push(...liste.map((p) => ({ ...p, ecran: `${nom}, ${ecran}` })));
  const demandes = await reseau(page, adresse, ouvert);
  page.on("pageerror", (e) => ajouter("page", [{ critere: "console-propre", detail: `erreur : ${e.message.split("\n")[0]}` }]));
  page.on("console", (m) => {
    // Un chargement coupé exprès laisse sa trace : ce n’est pas une erreur du jeu.
    if (m.type() !== "error" || (!ouvert && /Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text()))) return;
    ajouter("page", [{ critere: "console-propre", detail: `console : ${m.text().split("\n")[0].slice(0, 160)}` }]);
  });
  await page.addInitScript({ path: new URL("./mesures-page.js", import.meta.url).pathname });
  const ecrans = [];
  const remplissages = [];
  let repliEnQuestion = false;
  try {
    await page.goto(`${adresse}/?jeu=${jeu}&cible=${cible}&joueurs=${joueurs}&graine=3`);
    await page.waitForFunction(() => window.bancEcrans && document.getElementById("racine").childElementCount > 0, null, { timeout: 15_000 });
    const mesurer = async (etape, extra = {}) => {
      // Le temps des animations d’arrivée et des minuteurs d’affichage. Un classement et une rangée de mèmes arrivent un par un,
      // jusqu’à dix : on attend en plus que la dernière ligne soit posée.
      const unParUn = /resultats|classement|coeur|auteurs/.test(etape);
      await page.waitForTimeout(unParUn ? 2600 : 900);
      if (unParUn) await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === 1), null, { timeout: 4000 }).catch(() => {});
      const r = await page.evaluate((o) => window.mesurerEcran(o), { surface: cible, reduites, resultats: etape.startsWith("resultats"), ...extra });
      ecrans.push(etape);
      ajouter(etape, r.problemes);
      if (r.remplissage && !etape.startsWith("resultats")) remplissages.push({ ecran: `${nom}, ${etape}`, intro: etape.startsWith("intro"), ...r.remplissage });
      if (r.replis > 0 && etape.startsWith("jeu")) repliEnQuestion = true;
      await page.screenshot({ path: join(sortie, `${nom}-${etape.replace(/[^\w]+/g, "-")}.png`) });
      return r;
    };
    for (let etape = await page.evaluate(prochainEcran, { vus: ecrans, suiteMs: SUITE_MS }); etape; etape = await page.evaluate(prochainEcran, { vus: ecrans, suiteMs: SUITE_MS })) {
      const r = await mesurer(etape);
      // L’écran de fin le plus chargé : tous les joueurs, et la règle de départage sous le classement.
      if (cible === "tele" && etape.startsWith("resultats") && !ecrans.includes("resultats (égalité)")) {
        if (await page.evaluate(() => window.bancEcrans.egalite())) await mesurer("resultats (égalité)");
        else ajouter(etape, [{ critere: "zone-sure", detail: "la vue des résultats n’a pas d’`issue` : l’écran d’égalité n’a pas pu être vérifié" }]);
      }
      if (cible !== "telephone" || !etape.startsWith("jeu") || !(await page.evaluate(() => window.bancEcrans.question()))) continue;
      const base = etape.replace(" (suite)", "");
      const avecClavier = async (ecran) => {
        await page.evaluate((px) => {
          document.querySelector(".tel")?.style.setProperty("--clavier", `${px}px`);
          document.querySelector("#racine input, #racine textarea")?.focus();
        }, CLAVIER_PX);
        await mesurer(ecran, { clavier: true });
        await page.evaluate(() => {
          document.activeElement?.blur();
          document.querySelector(".tel")?.style.removeProperty("--clavier");
        });
      };
      if (r.champs > 0 && !ecrans.includes(`${base} (clavier)`)) await avecClavier(`${base} (clavier)`);
      // Le joueur répond : l’écran d’après l’envoi se vérifie aussi.
      if (!ecrans.includes(`${base} (envoyé)`) && (await page.evaluate(() => window.bancEcrans.jouer())) === null && (await page.evaluate(() => window.bancEcrans.etape())) === base) {
        const apres = await mesurer(`${base} (envoyé)`);
        if (apres.champs > 0) await avecClavier(`${base} (envoyé, clavier)`);
      }
    }
  } finally {
    await contexte.close();
  }
  return { problemes, ecrans, demandes, repliEnQuestion, remplissages };
}

/** Un même défaut se voit sur plusieurs écrans : une seule ligne, avec le premier écran et le nombre d’autres. */
function regrouper(problemes) {
  const groupes = new Map();
  for (const p of problemes) {
    const cle = `${p.critere}|${p.detail}`;
    const g = groupes.get(cle) ?? { ...p, ecrans: new Set() };
    g.ecrans.add(p.ecran);
    groupes.set(cle, g);
  }
  return [...groupes.values()].map(({ ecrans, critere, detail }) => {
    const [premier, ...autres] = ecrans;
    return { critere, detail: `${detail} [${premier}${autres.length > 0 ? ` et ${autres.length} autre${autres.length > 1 ? "s" : ""}` : ""}]` };
  });
}

/**
 * @param {{ racine: string, jeu: string, min: number, max: number, sortie: string }} options
 * @returns {Promise<{ problemes: { critere: string, detail: string }[], ecrans: number, remplissages: object[] }>}
 */
export async function verifierDansLeNavigateur({ racine, jeu, min, max, sortie }) {
  const { chromium } = await import(new URL("../../tests/e2e/outils.mjs", import.meta.url));
  await mkdir(sortie, { recursive: true });
  const serveur = await servir(racine, await assembler(racine));
  const navigateur = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
  try {
    const tele = { width: 1920, height: 1080 };
    const passes = [
      { jeu, cible: "tele", joueurs: max, ouvert: true, reduites: false, taille: tele, nom: `tele-${max}-joueurs` },
      { jeu, cible: "tele", joueurs: min, ouvert: false, reduites: true, taille: tele, nom: `tele-${min}-joueurs-sans-reseau` },
      ...TELEPHONES.map((t) => ({ jeu, cible: "telephone", joueurs: max, ouvert: t.reseau, reduites: t.reduites, taille: { width: t.width, height: t.height }, nom: t.nom })),
    ];
    const resultats = [];
    for (const passe of passes) resultats.push(await parcourir(navigateur, serveur.adresse, passe, sortie));
    const problemes = resultats.flatMap((r) => r.problemes);
    const remplissages = resultats.flatMap((r) => r.remplissages);
    for (const r of remplissages) {
      // L’illustration de l’introduction peut être un dessin haut ou large : un seul côté doit être rempli.
      if (r.intro) {
        if (Math.max(r.hauteur, r.largeur) < REMPLISSAGE || Math.min(r.hauteur, r.largeur) < REMPLISSAGE / 2) problemes.push({ critere: "ecran-rempli", ecran: r.ecran, detail: `l’illustration n’occupe que ${Math.round(r.largeur * 100)} % × ${Math.round(r.hauteur * 100)} % de son cadre` });
        continue;
      }
      for (const [sens, part] of [["hauteur", r.hauteur], ["largeur", r.largeur]]) {
        if (part < REMPLISSAGE) problemes.push({ critere: "ecran-rempli", ecran: r.ecran, detail: `le contenu n’occupe que ${Math.round(part * 100)} % de la ${sens} (67 % au moins)` });
      }
    }
    // Un son, une vidéo ou une page venus d’ailleurs, et rien à la place quand le réseau est coupé.
    const [avec, sans] = resultats;
    if ([...avec.demandes].some((t) => t !== "image") && !sans.repliEnQuestion) {
      problemes.push({ critere: "contenu-externe", ecran: "télé sans réseau", detail: "le jeu charge un contenu externe, et la télé ne montre aucun repli (élément [data-repli] avec une phrase) quand il manque" });
    }
    return { problemes: regrouper(problemes), ecrans: resultats.reduce((n, r) => n + r.ecrans.length, 0), remplissages };
  } finally {
    await navigateur.close();
    await serveur.fermer();
  }
}

export function navigateurDisponible() {
  return import(new URL("../../tests/e2e/outils.mjs", import.meta.url)).then(({ chromium }) => existsSync(chromium.executablePath()), () => false);
}
