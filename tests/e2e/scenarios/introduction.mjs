import { jouerAvecSession, ouvrirTele, ouvrirTelephone } from "../outils.mjs";

const NBSP = "\u00A0";

/** Lobby avec le Capitaine, un second humain et un bot, partie lancée. */
async function lancer(s) {
  const { page: tele, code } = await ouvrirTele(s);
  const capitaine = await ouvrirTelephone(s, code, "Capitaine");
  const joueur = await ouvrirTelephone(s, code, "Lucie");
  await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
  await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.length === 3, { timeout: 30_000 });
  await capitaine.page.getByRole("button", { name: "Lancer la partie" }).click();
  return { tele, capitaine, joueur };
}

/** Dernier critère mesuré : aucun défilement du document ni du corps de l’écran du téléphone. */
async function verifierSansDefilement(page, etiquette) {
  const exces = await page.evaluate(() => {
    const d = document.documentElement;
    const corps = [...document.querySelectorAll(".tel__corps")].map((c) => c.scrollHeight - c.clientHeight);
    return Math.max(d.scrollHeight - d.clientHeight, ...corps);
  });
  if (exces > 0) throw new Error(`${etiquette} : l’écran défile de ${exces} px.`);
}

export async function executer(browser) {
  await jouerAvecSession("introduction", browser, async (s) => {
    const { tele, capitaine, joueur } = await lancer(s);

    // 1. Règles : calque Next sur la télé, résumé sur les téléphones.
    await tele.getByRole("heading", { name: "Comment on joue" }).waitFor({ timeout: 30_000 });
    await capitaine.page.getByRole("heading", { name: "Comment on joue" }).waitFor({ timeout: 10_000 });
    await joueur.page.getByRole("heading", { name: "Comment on joue" }).waitFor({ timeout: 10_000 });
    if (!(await capitaine.page.getByRole("button", { name: "Passer l’introduction" }).count())) throw new Error("Le Capitaine n’a pas le bouton « Passer l’introduction ».");
    if (await joueur.page.getByRole("button", { name: "Passer l’introduction" }).count()) throw new Error("Un joueur ordinaire voit « Passer l’introduction ».");
    await s.capture(tele, "1-regles-tele");
    await s.capture(capitaine.page, "1-regles-capitaine");
    await s.capture(joueur.page, "1-regles-joueur");
    await verifierSansDefilement(joueur.page, "Règles (joueur)");

    // 2. « Tous prêts ? » : le joueur appuie, puis le Capitaine ; l’étape finit quand tous sont prêts (le bot compte prêt).
    await tele.getByRole("heading", { name: `Tous prêts${NBSP}?` }).waitFor({ timeout: 40_000 });
    await joueur.page.getByRole("button", { name: "Je suis prêt" }).waitFor({ timeout: 10_000 });
    await s.capture(tele, "2-prets-tele-0");
    await s.capture(joueur.page, "2-prets-joueur");
    await verifierSansDefilement(joueur.page, "Tous prêts (joueur)");
    await joueur.page.getByRole("button", { name: "Je suis prêt" }).click();
    await joueur.page.getByText("En attente des autres").waitFor({ timeout: 10_000 });
    await joueur.page.getByText(/\d sur \d prêts/).waitFor({ timeout: 10_000 });
    await tele.locator(".intro__carte--pret").nth(1).waitFor({ timeout: 10_000 });
    await s.capture(tele, "2-prets-tele-1");
    await s.capture(joueur.page, "2-pret-envoye");
    await capitaine.page.getByRole("button", { name: "Je suis prêt" }).click();

    // 3. Visite : plus de calque Next, plateau Godot visible ; les téléphones disent de regarder la télé.
    await joueur.page.getByRole("heading", { name: "Regarde la télé" }).waitFor({ timeout: 15_000 });
    await tele.locator(".intro").waitFor({ state: "detached", timeout: 10_000 });
    const opacite = await tele.locator(".plateau-godot").evaluate((el) => getComputedStyle(el).opacity);
    await tele.waitForTimeout(1500);
    await s.capture(tele, "3-visite-tele");
    await s.capture(joueur.page, "3-visite-joueur");
    await s.capture(capitaine.page, "3-visite-capitaine");
    if (Number(opacite) === 0 && Number(await tele.locator(".plateau-godot").evaluate((el) => getComputedStyle(el).opacity)) === 0) {
      throw new Error("Le plateau Godot n’est pas visible pendant la visite guidée.");
    }

    // 4. Fin de la visite (≈ 27 s) : dé d’ordre, calque « Qui commence ? », dé neutre « ? ».
    await joueur.page.getByRole("heading", { name: "Qui commence\u00A0?" }).waitFor({ timeout: 60_000 });
    await tele.getByRole("heading", { name: `Qui commence${NBSP}?` }).waitFor({ timeout: 10_000 });
    await joueur.page.getByText("?", { exact: true }).waitFor({ timeout: 5_000 });
    await s.capture(tele, "4-ordre-tele-0");
    await s.capture(joueur.page, "4-de-neutre");
    await verifierSansDefilement(joueur.page, "Qui commence ? (joueur)");
    await joueur.page.getByRole("button", { name: "Lancer" }).click();
    await joueur.page.getByLabel(/Ton dé\s: \d/).waitFor({ timeout: 10_000 });
    await s.capture(joueur.page, "4-de-obtenu");
    await tele.locator(".intro__carte--pret").first().waitFor({ timeout: 10_000 });
    await s.capture(tele, "4-ordre-tele-1");
    await capitaine.page.getByRole("button", { name: "Lancer" }).click();
    await joueur.page.getByText(/Tu joues en (premier|\de position)/).waitFor({ timeout: 30_000 });
    await s.capture(joueur.page, "4-position");
    return "règles, prêts, visite et dé d’ordre vérifiés";
  });

  // Seconde partie : le Capitaine passe l’introduction pendant les règles.
  await jouerAvecSession("introduction-passer", browser, async (s) => {
    const { tele, capitaine, joueur } = await lancer(s);
    await tele.getByRole("heading", { name: "Comment on joue" }).waitFor({ timeout: 30_000 });
    await capitaine.page.getByRole("button", { name: "Passer l’introduction" }).click();
    await joueur.page.getByRole("heading", { name: "Qui commence\u00A0?" }).waitFor({ timeout: 15_000 });
    await tele.getByRole("heading", { name: `Qui commence${NBSP}?` }).waitFor({ timeout: 15_000 });
    await s.capture(tele, "passer-ordre-tele");
    await s.capture(joueur.page, "passer-ordre-joueur");
    return "« Passer l’introduction » mène droit au dé d’ordre";
  });
}
