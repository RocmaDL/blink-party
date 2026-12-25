import { jouerAvecSession, ouvrirTele, ouvrirTelephone, piloterTour, BASE, passerIntroduction } from "../outils.mjs";

const joueursTele = (tele) => tele.evaluate(() => window.__plateauTele?.etat?.joueurs ?? []);

async function quitterParLeMenu(page) {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Quitter la partie" }).click();
  const dialogue = page.getByRole("dialog");
  await dialogue.getByRole("heading", { name: "Quitter la partie ?" }).waitFor();
  if (await dialogue.getByRole("button", { name: "Annuler" }).evaluate((e) => e !== document.activeElement)) {
    throw new Error("Annuler n’a pas le focus à l’ouverture de la confirmation.");
  }
  await dialogue.getByRole("button", { name: "Quitter", exact: true }).click();
}

export async function executer(browser) {
  await jouerAvecSession("quitter-et-embarquer", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const capitaine = await ouvrirTelephone(s, code, "Capitaine");

    // 1. Un téléphone qui scanne sans embarquer n’existe pas pour la télé.
    const ctx = await s.contexte({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const tardif = s.suivre(await ctx.newPage(), "Tardif");
    await tardif.goto(`${BASE}/j/${code}`, { waitUntil: "domcontentloaded" });
    await tardif.locator("#pseudo").waitFor({ timeout: 30_000 });
    await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "Capitaine"), { timeout: 60_000 });
    await tele.waitForTimeout(1500);
    let liste = await joueursTele(tele);
    if (liste.length !== 1) throw new Error(`La télé compte ${liste.length} joueur(s) avant « Embarquer » (attendu : 1).`);
    await capitaine.page.getByText("À bord · 1 sur 8").waitFor();

    // 2. Il embarque avec un astre précis, après l’ajout d’un bot.
    await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.length === 2, { timeout: 30_000 });
    const astres = tardif.locator("button.astre:not([disabled])");
    const choix = astres.last();
    const nomAstre = (await choix.getAttribute("aria-label"))?.split(",")[0];
    await choix.click();
    await tardif.locator("#pseudo").fill("Tardif");
    await tardif.getByRole("button", { name: "Embarquer" }).click();
    await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "Tardif"), { timeout: 15_000 }).catch(async (e) => { throw new Error(`Tardif absent : ${(await tardif.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 300)} / ${JSON.stringify(await joueursTele(tele))}`); });
    liste = await joueursTele(tele);
    const astreTardif = liste.find((j) => j.pseudo === "Tardif")?.astre;
    if (!astreTardif) throw new Error("Le pion de Tardif est absent de l’état de la télé.");
    await s.capture(tardif, "tardif-a-bord");
    const attendu = await tardif.evaluate(() => document.querySelector(".lobby-joueur--moi svg, .lobby-joueur--moi")?.outerHTML.length > 0);
    if (!attendu) throw new Error("La carte de Tardif manque sur son téléphone.");
    console.log(`    astre choisi : ${nomAstre} ; astre dans l’état de la télé : ${astreTardif}`);

    // 3. Quitter dans le lobby.
    const partant = await ouvrirTelephone(s, code, "Partant");
    await s.capture(partant.page, "menu-ferme");
    await quitterParLeMenu(partant.page);
    await partant.page.getByRole("heading", { name: "Tu as quitté la partie" }).waitFor();
    await tele.waitForFunction(() => !window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "Partant"), { timeout: 10_000 });
    await partant.page.waitForTimeout(2500);
    await partant.page.getByRole("button", { name: "Rejoindre à nouveau" }).waitFor();
    if ((await joueursTele(tele)).some((j) => j.pseudo === "Partant")) throw new Error("Partant est revenu tout seul.");
    await s.capture(partant.page, "parti-lobby");
    await partant.page.getByRole("button", { name: "Rejoindre à nouveau" }).click();
    await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "Partant"), { timeout: 15_000 });

    // 4. Un rechargement du Capitaine ne lui fait pas perdre le rôle.
    await capitaine.page.reload({ waitUntil: "domcontentloaded" });
    await capitaine.page.getByRole("button", { name: "Lancer la partie" }).waitFor({ timeout: 20_000 });
    await capitaine.page.waitForTimeout(3000);
    if (!(await capitaine.page.getByRole("button", { name: "Lancer la partie" }).count())) throw new Error("Le Capitaine a perdu son rôle après un rechargement.");
    if (await tardif.getByRole("button", { name: "Lancer la partie" }).count()) throw new Error("Un autre joueur est devenu Capitaine.");

    // 5. Quitter en partie : un bot prend la place et la partie continue.
    await capitaine.page.getByRole("button", { name: "Lancer la partie" }).click();
    await passerIntroduction(capitaine.page);
    await capitaine.page.getByRole("heading", { name: "Qui commence\u00A0?" }).waitFor({ timeout: 30_000 });
    const avant = (await joueursTele(tele)).find((j) => j.pseudo === "Partant");
    await quitterParLeMenu(partant.page);
    await partant.page.getByRole("heading", { name: "Tu as quitté la partie" }).waitFor();
    await partant.page.getByText("Un bot joue à ta place.").waitFor();
    if (await partant.page.getByRole("button", { name: "Rejoindre à nouveau" }).count()) throw new Error("Un bouton de retour est proposé en pleine partie.");
    await s.capture(partant.page, "parti-en-partie");
    await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "Partant" && j.estBot), { timeout: 10_000 });
    const apres = (await joueursTele(tele)).find((j) => j.pseudo === "Partant");
    if (avant && (apres.astre !== avant.astre || apres.couleur !== avant.couleur)) throw new Error("Le bot n’a pas gardé le pion de Partant.");
    await tardif.getByRole("heading", { name: "Qui commence\u00A0?" }).waitFor({ timeout: 30_000 }).catch(() => {});
    await piloterTour(s, tele, [capitaine, { page: tardif, pseudo: "Tardif" }], async () =>
      tele.evaluate(() => (window.__plateauTele?.etat?.tour ?? 0) >= 2),
    { delai: 10 * 60 * 1000 });
    await s.capture(tele, "tour-suivant");
    return "pas de joueur fantôme ; astre conservé ; départ en lobby puis en partie (bot) ; le Capitaine garde son rôle au rechargement.";
  });
}
