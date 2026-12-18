import { jouerAvecSession, ouvrirTele, ouvrirTelephone } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("rechargement-tele", browser, async (s) => {
    const teleData = await ouvrirTele(s);
    const tel1 = await ouvrirTelephone(s, teleData.code, "TeleReprise");
    const tel2 = await ouvrirTelephone(s, teleData.code, "Partenaire");
    // Il faut 3 participants pour lancer : le Capitaine ajoute un bot.
    await tel1.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await tel1.page.getByRole("button", { name: "Lancer la partie" }).click();
    await tel1.page.getByRole("heading", { name: "Dé d’ordre" }).waitFor({ timeout: 30_000 });
    await tel1.page.getByRole("button", { name: "Lancer", exact: true }).click({ timeout: 5000 }).catch(() => {});
    await s.capture(teleData.page, "avant-rechargement");
    const url = teleData.page.url();
    await teleData.page.reload({ waitUntil: "domcontentloaded" });
    await teleData.page.waitForURL(url, { timeout: 15_000 });
    await teleData.page.locator(".lobby").waitFor({ state: "detached", timeout: 30_000 });
    await s.capture(teleData.page, "apres-rechargement");
    if (!(await teleData.page.locator("body").innerText()).includes("TeleReprise")) {
      throw new Error("La Télé rechargée ne montre pas le joueur de la partie initiale.");
    }
    return `Télé rechargée en cours du tour ; code ${teleData.code} conservé`;
  });
}
