import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const require = createRequire("/home/rocma/Dev/apercu/package.json");
export const { chromium } = require("playwright");

export const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
export const SORTIE = process.env.SORTIE ?? "/tmp/claude-1000/s/964767848314/scratchpad/e2e-suite/";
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
    return ctx;
  }

  async function capture(page, nomCapture) {
    const fichier = path.join(dossier, `${nomCapture}.png`);
    await page.screenshot({ path: fichier, fullPage: true, animations: "disabled" });
    return fichier;
  }

  async function fermer() {
    await Promise.all(contextes.map((ctx) => ctx.close().catch((e) => erreurs.push(`fermeture contexte: ${e.message}`))));
  }

  function verifierErreurs() {
    if (erreurs.length) throw new Error(`Erreurs navigateur (${erreurs.length}) :\n${[...new Set(erreurs)].join("\n")}`);
  }

  return { nom, browser, dossier, erreurs, contextes, contexte, suivre, capture, fermer, verifierErreurs };
}

export async function ouvrirTele(session) {
  const ctx = await session.contexte({ viewport: { width: 1920, height: 1080 } });
  const page = session.suivre(await ctx.newPage(), "Télé");
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/tele\/[A-Z0-9]{4}$/, { timeout: 30_000 });
  const code = page.url().split("/").at(-1);
  try {
    await page.locator(".lobby").waitFor({ timeout: 15_000 });
  } catch {
    const ecran = (await page.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 250);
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
  await page.getByRole("heading", { name: "Tu es à bord" }).waitFor({ timeout: 20_000 });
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
    await bouton.click({ timeout: 1200 });
    return true;
  }
  return false;
}

/** Une action disponible par téléphone à chaque passage, avec gestion du mini-jeu. */
export async function jouerAction(page, index = 0) {
  if (page.isClosed()) return false;
  const champ = page.getByLabel("Ton estimation");
  if (await champ.count()) {
    const n = Math.min(90, 30 + index * 17);
    await champ.fill(String(n));
    return cliquerDisponible(page, "Envoyer");
  }

  const selecteurs = [
    "button.cible",
    "button.offre",
  ];
  for (const selecteur of selecteurs) {
    const bouton = page.locator(selecteur).first();
    if (await bouton.count() && await bouton.isEnabled().catch(() => false)) {
      await bouton.click({ timeout: 1000 });
      return true;
    }
  }

  for (const nom of [
    "Lancer le dé",
    "Je suis prêt",
    "Garder mes pièces",
    "Rien pour moi",
    "Acheter le Blink",
    "Prendre",
  ]) {
    if (await cliquerDisponible(page, nom)) return true;
  }

  const route = page.getByRole("heading", { name: "Choisis ta route" });
  if (await route.count()) {
    const bouton = page.locator(".tel__bas button").first();
    if (await bouton.count() && await bouton.isEnabled().catch(() => false)) {
      await bouton.click({ timeout: 1000 });
      return true;
    }
  }

  const acheter = page.getByRole("button", { name: "Acheter", exact: true }).first();
  if (await acheter.count() && await acheter.isEnabled().catch(() => false)) {
    await acheter.click({ timeout: 1000 });
    return true;
  }
  return false;
}

export async function piloterTour(session, tele, telephones, conditionFin, { delai = DELAI_SCENARIO, capturePhases = false } = {}) {
  const debut = Date.now();
  const prises = new Set();
  let dernierePhase = "";
  while (Date.now() - debut < delai) {
    for (let i = 0; i < telephones.length; i++) {
      await jouerAction(telephones[i].page, i);
    }
    const texte = await tele.locator("body").innerText().catch(() => "");
    const phase = (await tele.locator(".jeu__tour").textContent().catch(() => "")) + "|" +
      (await tele.locator(".jeu__consigne").innerText().catch(() => "")) + "|" +
      (await tele.locator(".tele-ecran--releve h1").first().innerText().catch(() => "")) + "|" +
      texte.slice(0, 60);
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
  throw new Error(`Délai dépassé (${Math.round(delai / 1000)} s) ; dernier écran Télé : ${(await tele.locator("body").innerText().catch(() => "")).slice(0, 500)}`);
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
