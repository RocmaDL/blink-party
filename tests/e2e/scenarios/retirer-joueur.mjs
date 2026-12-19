import { jouerAvecSession, ouvrirTele, ouvrirTelephone } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("retirer-joueur", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const capitaine = await ouvrirTelephone(s, code, "Capitaine");
    const retire = await ouvrirTelephone(s, code, "HumainRetire");
    await ouvrirTelephone(s, code, "AutreJoueur");

    const ligneReglages = capitaine.page.locator(".lobby-reglages");
    try {
      await ligneReglages.waitFor({ timeout: 10_000 });
    } catch {
      const capture = await s.capture(capitaine.page, "diagnostic-reglages-absents");
      throw new Error(`L’écran du Capitaine n’affiche pas les réglages : ${(await capitaine.page.locator("main").innerText()).replace(/\s+/g, " ")} (capture ${capture})`);
    }
    await ligneReglages.click();
    const feuille = capitaine.page.getByRole("dialog", { name: "Réglages" });
    const ok = feuille.getByRole("button", { name: "OK" });
    await ok.focus();
    await capitaine.page.keyboard.press("Tab");
    if (!(await feuille.evaluate((element) => element.contains(document.activeElement)))) {
      throw new Error("Le focus est sorti de la feuille des réglages.");
    }
    await capitaine.page.keyboard.press("Escape");
    await feuille.waitFor({ state: "detached" });
    if (await ligneReglages.evaluate((element) => element !== document.activeElement)) {
      throw new Error("Le focus n’est pas revenu à la ligne des réglages.");
    }

    await capitaine.page.getByRole("button", { name: "Retirer HumainRetire", exact: true }).click();
    const dialogue = capitaine.page.getByRole("dialog");
    await dialogue.getByRole("heading", { name: "Retirer HumainRetire de la partie ?" }).waitFor();
    if (await dialogue.getByRole("button", { name: "Annuler" }).evaluate((element) => element !== document.activeElement)) {
      throw new Error("Annuler n’a pas reçu le focus à l’ouverture de la confirmation.");
    }
    await capitaine.page.keyboard.press("Tab");
    if (await dialogue.getByRole("button", { name: "Retirer", exact: true }).evaluate((element) => element !== document.activeElement)) {
      throw new Error("Le bouton Retirer n’est pas accessible au clavier après Annuler.");
    }
    await capitaine.page.keyboard.press("Enter");
    await retire.page.getByRole("heading", { name: "Le Capitaine t’a retiré de la partie" }).waitFor();
    await tele.waitForFunction(
      () => !window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "HumainRetire"),
      { timeout: 10_000 },
    );
    await retire.page.waitForTimeout(2500);
    await retire.page.getByRole("button", { name: "Rejoindre à nouveau" }).waitFor();
    if ((await retire.page.locator("main").innerText()).includes("RetraitHumain")) {
      throw new Error("Le téléphone retiré est revenu tout seul.");
    }

    await retire.page.getByRole("button", { name: "Rejoindre à nouveau" }).click();
    await tele.waitForFunction(
      () => window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "HumainRetire"),
      { timeout: 15_000 },
    );
    await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await tele.waitForFunction(
      () => window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "Bot Orion"),
      { timeout: 10_000 },
    );
    await capitaine.page.getByRole("button", { name: "Retirer Bot Orion", exact: true }).click();
    await tele.waitForFunction(
      () => !window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "Bot Orion"),
      { timeout: 10_000 },
    );
    if (await capitaine.page.getByRole("dialog").count()) {
      throw new Error("Le retrait d’un bot ne doit pas demander de confirmation.");
    }
    await s.capture(capitaine.page, "apres-retrait-bot");
    await s.capture(retire.page, "apres-retour");
    return "un humain est retiré puis revient avec son pseudo ; un bot est retiré sans confirmation.";
  });
}
