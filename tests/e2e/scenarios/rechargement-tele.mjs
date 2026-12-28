import { jouerAvecSession, ouvrirTele, ouvrirTelephone, passerIntroduction } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("rechargement-tele", browser, async (s) => {
    const teleData = await ouvrirTele(s);
    const tel1 = await ouvrirTelephone(s, teleData.code, "TeleReprise");
    const tel2 = await ouvrirTelephone(s, teleData.code, "Partenaire");
    // Il faut 3 participants pour lancer : le Capitaine ajoute un bot.
    await tel1.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await tel1.page.getByRole("button", { name: "Lancer la partie" }).click();
    await passerIntroduction(tel1.page);
    await tel1.page.getByRole("heading", { name: "Qui commence\u00A0?" }).waitFor({ timeout: 30_000 });
    await tel1.page.getByRole("button", { name: "Lancer le dé d’ordre" }).click({ timeout: 5000 }).catch(() => {});
    await s.capture(teleData.page, "avant-rechargement");
    const url = teleData.page.url();
    await teleData.page.reload({ waitUntil: "domcontentloaded" });
    await teleData.page.waitForURL(url, { timeout: 15_000 });
    await teleData.page.waitForFunction(
      () => window.__plateauTele?.etat?.phase !== "lobby" && window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "TeleReprise"),
      { timeout: 30_000 },
    );
    await s.capture(teleData.page, "apres-rechargement");
    return `Télé rechargée en cours du tour ; code ${teleData.code} conservé`;
  });
}
