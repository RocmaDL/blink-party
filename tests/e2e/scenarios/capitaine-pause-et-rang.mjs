import { jouerAvecSession, ouvrirTele, ouvrirTelephone, passerIntroduction, priverDeFilms } from "../outils.mjs";

/** Ouvre le menu du téléphone et touche une entrée. */
async function menu(page, entree) {
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: entree }).click();
}

async function entreesDuMenu(page) {
  await page.getByRole("button", { name: "Menu" }).click();
  const noms = await page.getByRole("menuitem").allInnerTexts();
  await page.keyboard.press("Escape");
  return noms.join(" / ");
}

export async function executer(browser) {
  await jouerAvecSession("capitaine-pause-et-rang", browser, async (s) => {
    const { ctx, page: tele, code } = await ouvrirTele(s);
    await priverDeFilms(ctx);
    const { page: cap } = await ouvrirTelephone(s, code, "Rose");
    const { page: autre } = await ouvrirTelephone(s, code, "Lucie");
    await cap.getByRole("button", { name: "Ajouter un bot" }).click();
    await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.length === 3, { timeout: 30_000 });
    await cap.getByRole("button", { name: "Lancer la partie" }).click();
    for (const page of [cap, autre]) await page.getByRole("heading", { name: "Le but du jeu", exact: true }).waitFor({ timeout: 30_000 });

    // 1. La pause : le Capitaine seul peut la poser et la lever, tous les écrans la montrent, et les chronos s’arrêtent. Elle
    // tombe sur le film du début, seul moment du premier tour qui avance tout seul : le plateau, lui, attend les joueurs.
    const avant = await entreesDuMenu(autre);
    if (/pause|Capitaine/i.test(avant)) throw new Error(`Un joueur ordinaire voit les commandes du Capitaine : ${avant}.`);
    await menu(cap, "Mettre en pause");
    for (const page of [tele, cap, autre]) await page.getByRole("heading", { name: "Partie en pause" }).waitFor({ timeout: 10_000 });
    if (await autre.getByRole("button", { name: "Reprendre la partie" }).count()) throw new Error("Un joueur ordinaire peut reprendre la partie.");
    // Photo sans figer les animations : posée pendant le rideau entre deux écrans, la pause doit quand même se voir.
    const photoTele = (nom) => tele.screenshot({ path: `${s.dossier}/${nom}.png`, timeout: 60_000 });
    await photoTele("1-pause-tele-0");
    await s.capture(cap, "1-pause-capitaine");
    await s.capture(autre, "1-pause-joueur");
    // Bien plus que ce qu’il restait : la télé renonce au film en huit secondes, puis laisse le temps de lire le résumé.
    await tele.waitForTimeout(20_000);
    await photoTele("1-pause-tele-20s");
    const film = await tele.evaluate(() => window.__plateauTele.etat.presentation?.id ?? null);
    if (film !== "intro") throw new Error("La partie avance pendant la pause : le film du début est passé.");
    await cap.getByRole("button", { name: "Reprendre la partie" }).click();
    for (const page of [tele, cap, autre]) await page.getByRole("heading", { name: "Partie en pause" }).waitFor({ state: "detached", timeout: 10_000 });
    await passerIntroduction([{ page: cap }, { page: autre }]);

    // 2. Le rang : donné à Lucie, il quitte Rose ; un bot n’est jamais proposé.
    await menu(cap, "Changer de Capitaine");
    await cap.getByRole("heading", { name: "Qui devient Capitaine\u00A0?" }).waitFor({ timeout: 5_000 });
    const candidats = cap.locator(".rang-candidats").getByRole("button");
    const lucie = candidats.and(cap.getByRole("button", { name: "Lucie", exact: true }));
    if (await candidats.count() !== 1 || await lucie.count() !== 1) throw new Error(`Candidats inattendus : ${await candidats.allInnerTexts()}.`);
    await s.capture(cap, "2-rang-choix");
    await lucie.click();
    await autre.getByText(/Te voilà Capitaine/).waitFor({ timeout: 10_000 });
    await s.capture(autre, "2-rang-recu");
    const apres = await entreesDuMenu(cap);
    if (/pause|Capitaine/i.test(apres)) throw new Error(`L’ancien Capitaine garde ses commandes : ${apres}.`);
    await menu(autre, "Mettre en pause");
    await cap.getByRole("heading", { name: "Partie en pause" }).waitFor({ timeout: 10_000 });
    await autre.getByRole("button", { name: "Reprendre la partie" }).click();
    await tele.getByRole("heading", { name: "Partie en pause" }).waitFor({ state: "detached", timeout: 10_000 });
    return "pause posée et levée, chrono arrêté, rang donné et commandes passées avec lui";
  });
}
