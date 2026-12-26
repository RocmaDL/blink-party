import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";

// Playwright vient d’abord des dépendances du dépôt (npm install à la racine) ; repli sur l’ancien projet externe.
function chargerPlaywright() {
  try {
    return createRequire(import.meta.url)("playwright");
  } catch {
    try {
      return createRequire("/home/rocma/Dev/apercu/package.json")("playwright");
    } catch {
      throw new Error("Playwright introuvable : lancez « npm install » à la racine du dépôt (puis « npx playwright install chromium »).");
    }
  }
}
export const { chromium } = chargerPlaywright();

/**
 * E2E_ANGLE=gl-egl : rendu GPU (bien plus rapide que SwiftShader, surtout pour les captures avec Godot). Sans décodage vidéo par
 * la carte graphique : sans fenêtre, le premier mème animé y tuait le processus graphique de Chromium, et la 3D de la télé avec
 * (constaté le 26/12/2026 ; un vrai Chrome avec fenêtre lit les mêmes vidéos sans rien perdre).
 */
export const lancerNavigateur = () => chromium.launch({
  args: process.env.E2E_ANGLE
    ? ["--mute-audio", `--use-angle=${process.env.E2E_ANGLE}`, "--ignore-gpu-blocklist", "--disable-accelerated-video-decode"]
    : ["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

export const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
export const SORTIE = process.env.SORTIE ?? "test-results/e2e/";
export const DELAI_SCENARIO = Number(process.env.E2E_TIMEOUT_MS ?? 12 * 60 * 1000);

export async function creerSession(nom, browser) {
  const dossier = path.join(SORTIE, nom);
  await mkdir(dossier, { recursive: true });
  const erreurs = [];
  const pages = new Map();
  const contextes = [];

  function suivre(page, etiquette) {
    pages.set(page, etiquette);
    page.on("pageerror", (e) => erreurs.push(`${etiquette} pageerror: ${e.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") erreurs.push(`${etiquette} console: ${message.text()}`);
    });
    return page;
  }

  async function contexte(options) {
    const ctx = await browser.newContext(options);
    contextes.push(ctx);
    await viserServeur(session, ctx);
    return ctx;
  }

  async function capture(page, nomCapture) {
    const fichier = path.join(dossier, `${nomCapture}.png`);
    await page.screenshot({ path: fichier, fullPage: true, animations: "disabled", timeout: 120_000 });
    return fichier;
  }

  async function fermer() {
    await Promise.all(contextes.map((ctx) => ctx.close().catch((e) => erreurs.push(`fermeture contexte: ${e.message}`))));
  }

  function verifierErreurs() {
    if (erreurs.length) throw new Error(`Erreurs navigateur (${erreurs.length}) :\n${[...new Set(erreurs)].join("\n")}`);
  }

  // E2E_PORT_SERVEUR : posé par lancer.mjs quand les scénarios jouent sur leur propre serveur (E2E_SERVEUR_PRIVE).
  const session = { portServeur: Number(process.env.E2E_PORT_SERVEUR) || null, nom, browser, dossier, erreurs, contextes, contexte, suivre, capture, fermer, verifierErreurs };
  return session;
}

/** Un scénario qui a son propre serveur de jeu (`session.portServeur`) y envoie ses pages ; les autres gardent celui du site. */
async function viserServeur(session, ctx) {
  if (!session.portServeur) return;
  await ctx.route("**/api/config", async (route) => {
    const reponse = await route.fetch();
    await route.fulfill({ response: reponse, json: { ...await reponse.json(), portServeur: session.portServeur } });
  });
}

/** `telephone` : montre dans le coin de la télé le téléphone du joueur dont c’est le tour (touche T). */
export async function ouvrirTele(session, { telephone = false } = {}) {
  const ctx = await session.contexte({ viewport: { width: 1920, height: 1080 } });
  const page = session.suivre(await ctx.newPage(), "Télé");
  await page.goto(`${BASE}/${telephone ? "?telephone=1" : ""}`, { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/tele\/[A-Z0-9]{4}(\?|$)/, { timeout: 30_000 });
  const code = new URL(page.url()).pathname.split("/").at(-1);
  try {
    await page.locator(".lobby").waitFor({ timeout: 15_000 });
  } catch {
    const ecran = (await page.locator("body").textContent().catch(() => "")).replace(/\s+/g, " ").slice(0, 250);
    throw new Error(`La Télé n’a pas reçu l’état du lobby pour ${code} (écran : ${ecran || "vide"}).`);
  }
  return { ctx, page, code };
}

export async function ouvrirTelephone(session, code, pseudo, ctxExistant) {
  const ctx = ctxExistant ?? await session.contexte({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = session.suivre(await ctx.newPage(), pseudo);
  await page.goto(`${BASE}/j/${code}`, { waitUntil: "domcontentloaded" });
  await page.locator("#pseudo").waitFor({ timeout: 30_000 });
  await page.locator("#pseudo").fill(pseudo);
  await page.getByRole("button", { name: "Embarquer" }).click();
  try {
    await page.waitForFunction((nom) => {
      const titre = [...document.querySelectorAll("main h1")].some((h) => h.textContent?.trim() === "Tu es à bord");
      const pseudoAffiche = [...document.querySelectorAll(".bp-entete__pseudo")].some((el) => el.textContent?.trim() === nom);
      return titre || pseudoAffiche;
    }, pseudo, { timeout: 20_000 });
  } catch {
    const ecran = await page.locator("main").textContent().catch(() => "");
    let capture = "impossible";
    try {
      capture = await session.capture(page, `embarquement-${pseudo}`);
    } catch {}
    throw new Error(
      `${pseudo} n’a pas rejoint la partie après avoir embarqué (écran : ${(ecran || "vide").replace(/\s+/g, " ").slice(0, 400)} ; ` +
      `erreurs navigateur : ${session.erreurs.filter((erreur) => erreur.startsWith(`${pseudo} `)).join(" | ") || "aucune"} ; capture : ${capture}).`,
    );
  }
  return { ctx, page, pseudo };
}

export async function captureEtapes(session, tele, telephones, prefixe = "etape") {
  await session.capture(tele, `${prefixe}-tele`);
  for (let i = 0; i < telephones.length; i++) {
    if (telephones[i]?.page && !telephones[i].page.isClosed()) {
      await session.capture(telephones[i].page, `${prefixe}-telephone-${i + 1}`);
    }
  }
}

export async function cliquerDisponible(page, nom) {
  const bouton = page.getByRole("button", { name: nom, exact: true }).first();
  if (await bouton.count() && await bouton.isEnabled().catch(() => false)) {
    try {
      await bouton.click({ timeout: 1200 });
    } catch {
      return false;
    }
    return true;
  }
  return false;
}

/** Une action disponible par téléphone à chaque passage, avec gestion du mini-jeu. `sansDe` : ne lance pas le dé du tour. */
export async function jouerAction(page, index = 0, { sansDe = false } = {}) {
  if (page.isClosed()) return false;
  const champ = page.getByLabel("Ton compte");
  if (await champ.count()) {
    const n = Math.min(90, 30 + index * 17);
    try {
      await champ.fill(String(n));
    } catch {
      return false;
    }
    return cliquerDisponible(page, "Envoyer");
  }

  // La Lunette : un quartier sur la carte, puis « Envoyer le Blink ». Le bouton reste grisé tant que rien n’est choisi.
  const envoyerBlink = page.getByRole("button", { name: /^Envoyer le Blink/ }).first();
  if (await envoyerBlink.count()) {
    if (!await envoyerBlink.isEnabled().catch(() => false)) {
      await page.locator(".bp-mini-carte [role=button]").first().click({ timeout: 1000 }).catch(() => undefined);
    }
    if (await envoyerBlink.isEnabled().catch(() => false)) {
      return envoyerBlink.click({ timeout: 1000 }).then(() => true, () => false);
    }
    return cliquerDisponible(page, "Passer");
  }

  // Les paris sur le dé d’un autre : un téléphone sur deux parie, l’autre passe, pour que le dé n’attende pas cinq secondes.
  if (await page.locator(".pari").count()) {
    if (index % 2 === 0) return cliquerDisponible(page, "Je passe");
    try {
      await page.locator(".pari__choix button:not([disabled])").nth(1).click({ timeout: 1000 });
      return true;
    } catch {
      return false;
    }
  }

  const selecteurs = [
    "button.cible",
    ".offres button",
  ];
  for (const selecteur of selecteurs) {
    const bouton = page.locator(selecteur).first();
    if (await bouton.count() && await bouton.isEnabled().catch(() => false)) {
      try {
        await bouton.click({ timeout: 1000 });
        return true;
      } catch {
        return false;
      }
    }
  }

  for (const nom of [
    ...(sansDe ? [] : ["Lancer le dé"]),
    "Lancer le dé d’ordre",
    "Lancer le dé du duel",
    "Lancer",
    // La Cueillette : une pomme, puis on garde.
    "Je garde",
    "Cueillir",
    "Je suis prêt",
    "Rien pour moi",
    "Continuer",
    "Prendre",
  ]) {
    if (await cliquerDisponible(page, nom)) return true;
  }

  // Choix de route (« Quelle route ? ») : le bouton marqué par défaut, sinon le premier.
  const routes = page.locator("button.bp-route:not([disabled])");
  if (await routes.count()) {
    try {
      await routes.first().click({ timeout: 1000 });
      return true;
    } catch {
      return false;
    }
  }

  const acheter = page.getByRole("button", { name: /^Acheter( une Graine,.*)?$/ }).first();
  if (await acheter.count() && await acheter.isEnabled().catch(() => false)) {
    try {
      await acheter.click({ timeout: 1000 });
      return true;
    } catch {
      return false;
    }
  }
  // Rien d’utile à faire à cette attraction (trop cher, personne à qui prendre) : on repart.
  return cliquerDisponible(page, "Passer");
}

async function textePage(page) {
  if (!page || page.isClosed()) return "(page fermée)";
  // Texte visible seulement (innerText) : la télé n’a pas de <main>, et le textContent du <body>
  // ramenait les scripts de flux de Next (volumineux, lent à lire sur une machine chargée).
  const texte = await page.evaluate(() => (document.querySelector("main") ?? document.body).innerText).catch(() => "");
  return texte?.replace(/\s+/g, " ").trim() || "(écran vide ou en rechargement)";
}

async function echecPilotage(session, tele, telephones, message) {
  const ecrans = [
    `Télé : ${(await textePage(tele)).slice(0, 1000)}`,
    ...await Promise.all(telephones.map(async (telephone) =>
      `${telephone.pseudo} : ${(await textePage(telephone.page)).slice(0, 1000)}`)),
  ];
  const captures = [];
  for (let i = 0; i < telephones.length + 1; i++) {
    const page = i === 0 ? tele : telephones[i - 1].page;
    const nom = i === 0 ? "blocage-tele" : `blocage-telephone-${i}`;
    if (!page || page.isClosed()) continue;
    try {
      captures.push(await session.capture(page, nom));
    } catch (e) {
      captures.push(`${nom}: capture impossible (${e.message})`);
    }
  }
  return new Error(
    `${message}\n${ecrans.join("\n")}\nCaptures : ${captures.join(", ") || "aucune"}`,
  );
}

export async function piloterTour(session, tele, telephones, conditionFin, { delai = DELAI_SCENARIO, capturePhases = false } = {}) {
  const debut = Date.now();
  const delaiSansProgres = 3 * 60 * 1000;
  let dernierProgres = debut;
  let derniereSignature = "";
  const prises = new Set();
  let dernierePhase = "";
  while (Date.now() - debut < delai) {
    for (let i = 0; i < telephones.length; i++) {
      try {
        await jouerAction(telephones[i].page, i);
      } catch {
        // The page can be transitioning or a control can disappear between polling and clicking.
      }
    }
    const texte = await textePage(tele);
    const textesTelephones = await Promise.all(telephones.map((telephone) => textePage(telephone.page)));
    const signature = [texte, ...textesTelephones].join("|");
    if (signature !== derniereSignature) {
      derniereSignature = signature;
      dernierProgres = Date.now();
    } else if (Date.now() - dernierProgres >= delaiSansProgres) {
      throw await echecPilotage(session, tele, telephones,
        `Aucun progrès observable depuis ${Math.round((Date.now() - dernierProgres) / 1000)} s (seuil : ${Math.round(delaiSansProgres / 1000)} s).`);
    }
    // Lecture immédiate : un `locator.textContent()` attendrait 30 s un titre que l’écran du moment n’a pas.
    const titre = await tele.evaluate(() => document.querySelector("h1")?.textContent ?? "").catch(() => "");
    const phase = `${titre}|${texte.slice(0, 60)}`;
    if (capturePhases && phase !== dernierePhase) {
      dernierePhase = phase;
      const cle = phase.replace(/[^a-zA-Z0-9-]+/g, "-").slice(0, 60) || `phase-${prises.size}`;
      if (!prises.has(cle) && prises.size < 18) {
        prises.add(cle);
        await session.capture(tele, `phase-${String(prises.size).padStart(2, "0")}-${cle}`);
      }
    }
    if (await conditionFin(texte, tele)) return { texte, dureeMs: Date.now() - debut, phases: prises.size };
    await tele.waitForTimeout(300);
  }
  throw await echecPilotage(session, tele, telephones,
    `Délai maximal de pilotage dépassé (${Math.round(delai / 1000)} s) ; dernier progrès il y a ${Math.round((Date.now() - dernierProgres) / 1000)} s.`);
}

export async function attendreTour(tele, numero, timeout = 60_000) {
  await tele.waitForFunction(
    (n) => Number(document.querySelector(".jeu__tour")?.textContent?.match(/Tour\s+(\d+)/)?.[1] ?? 0) >= n,
    numero,
    { timeout },
  );
}

export function resume(nom, texte) {
  console.log(`  ${nom} : ${texte}`);
}

export async function jouerAvecSession(nom, browser, action) {
  const session = await creerSession(nom, browser);
  try {
    const resultat = await action(session);
    session.verifierErreurs();
    resume(nom, resultat ?? "terminé");
  } finally {
    await session.fermer();
  }
}

/** Le Capitaine passe l’introduction (règles, « Tous prêts ? », visite) pour aller droit au dé d’ordre. */
export async function passerIntroduction(page) {
  await page.getByRole("button", { name: "Passer l’introduction" }).click({ timeout: 20_000 });
}

/** Vérifie que le site et le serveur de jeu répondent ; renvoie la liste des problèmes (vide si tout va bien). `serveurPrive` : le scénario a son serveur, celui de développement peut dormir. */
export async function verifierPile({ serveurPrive = false } = {}) {
  const problemes = [];
  const lire = async (url) => {
    const reponse = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    return reponse;
  };
  let portServeur = 2567;
  try {
    await lire(`${BASE}/`);
    try {
      const config = await (await lire(`${BASE}/api/config`)).json();
      if (Number.isInteger(config.portServeur)) portServeur = config.portServeur;
    } catch {
      // /api/config absent : on garde le port par défaut.
    }
  } catch (e) {
    problemes.push(`Le site ne répond pas sur ${BASE} (${e.message}). Démarrez la pile : npm run dev ou npm run soiree.`);
  }
  if (serveurPrive) return problemes;
  const urlServeur = `${new URL(BASE).protocol}//${new URL(BASE).hostname}:${portServeur}/sante`;
  try {
    await lire(urlServeur);
  } catch (e) {
    problemes.push(`Le serveur de jeu ne répond pas sur ${urlServeur} (${e.message}).`);
  }
  return problemes;
}
