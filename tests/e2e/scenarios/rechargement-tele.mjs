import { jouerAvecSession, miniJeuCommence, ouvrirTele, ouvrirTelephone, passerIntroduction, piloterTour, priverDeFilms } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("rechargement-tele", browser, async (s) => {
    const teleData = await ouvrirTele(s);
    const tel1 = await ouvrirTelephone(s, teleData.code, "TeleReprise");
    const tel2 = await ouvrirTelephone(s, teleData.code, "Partenaire");
    // Il faut 3 participants pour lancer : le Capitaine ajoute un bot.
    await tel1.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await tel1.page.getByRole("button", { name: "Lancer la partie" }).click();
    await passerIntroduction([tel1, tel2]);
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

    // En plein mini-jeu : la page le dessine seule. Le plateau, long à revenir, ne doit pas le cacher.
    await priverDeFilms(teleData.ctx);
    await piloterTour(s, teleData.page, [tel1, tel2], miniJeuCommence);
    await teleData.page.reload({ waitUntil: "domcontentloaded" });
    await teleData.page.waitForFunction(() => window.__plateauTele?.etat?.phase === "mini_jeu", undefined, { timeout: 15_000 });
    const debut = Date.now();
    await teleData.page.waitForFunction(() => !document.querySelector(".chargement"), undefined, { timeout: 3_000 }).catch(() => {
      throw new Error("L’écran de chargement cache encore le mini-jeu 3 s après le rechargement de la télé.");
    });
    const attente = Date.now() - debut;
    await s.capture(teleData.page, "apres-rechargement-mini-jeu");
    return `Télé rechargée en cours du tour, puis en plein mini-jeu (${attente} ms de chargement) ; code ${teleData.code} conservé`;
  });
}
