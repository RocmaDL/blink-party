import { BASE, jouerAction, jouerAvecSession, ouvrirTele, ouvrirTelephone, passerIntroduction } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("reconnexion-telephone", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const tel = await ouvrirTelephone(s, code, "RetourJoueur");
    const autre = await ouvrirTelephone(s, code, "AutreJoueur");
    // Il faut 3 participants pour lancer : le Capitaine ajoute un bot.
    await tel.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await tel.page.getByRole("button", { name: "Lancer la partie" }).click();
    await passerIntroduction([tel, autre]);
    // On s’arrête au tour de l’autre joueur, dé en main : la partie l’attend sans limite de temps, rien ne bouge pendant la coupure.
    const attendAutre = () => tele.evaluate(() => {
      const e = window.__plateauTele?.etat;
      return e?.phase === "tour_joueur" && e.etape === "choix" && e.joueurs.find((j) => j.id === e.joueurActifId)?.pseudo === "AutreJoueur";
    });
    for (const limite = Date.now() + 5 * 60_000; !await attendAutre();) {
      if (Date.now() > limite) throw new Error("Le tour d’AutreJoueur n’est jamais venu.");
      await jouerAction(tel.page, 0).catch(() => false);
      await jouerAction(autre.page, 1, { sansDe: true }).catch(() => false);
      await tele.waitForTimeout(300);
    }
    const sac = async (page) => {
      await page.getByRole("tab", { name: /^Mes objets/ }).click();
      return (await page.locator(".mes-objets").innerText()).replace(/\s+/g, " ");
    };
    const inventaireAvant = await sac(tel.page);
    await s.capture(tel.page, "avant-fermeture");
    const avant = (await tel.page.locator(".tel__compteurs").innerText().catch(() => "")).replace(/\s+/g, " ");
    await tel.page.close();
    const retour = s.suivre(await tel.ctx.newPage(), "RetourJoueur reconnecté");
    await retour.goto(`${BASE}/j/${code}`, { waitUntil: "domcontentloaded" });
    await retour.getByText("RetourJoueur", { exact: true }).first().waitFor({ timeout: 30_000 });
    await retour.locator(".tel__compteurs").waitFor({ timeout: 30_000 });
    await s.capture(retour, "apres-reconnexion");
    const apres = (await retour.locator(".tel__compteurs").innerText()).replace(/\s+/g, " ");
    if (avant && avant !== apres) throw new Error(`Compteurs modifiés après reconnexion (${avant} → ${apres}).`);
    try {
      await tele.locator(".lobby__liste").waitFor({ state: "detached", timeout: 15_000 });
    } catch {
      const diagnostic = await tele.evaluate(() => ({
        phase: window.__plateauTele?.etat?.phase,
        lobby: document.querySelector(".lobby__liste") !== null,
        texte: document.body.innerText.slice(0, 250),
      }));
      throw new Error(`Le lobby reste visible après le lancement : ${JSON.stringify(diagnostic)}`);
    }
    const inventaireApres = await sac(retour);
    if (inventaireAvant !== inventaireApres) throw new Error(`Inventaire modifié après reconnexion (${inventaireAvant} → ${inventaireApres}).`);
    await s.capture(retour, "inventaire-retrouve");
    return `pseudo, compteurs (${apres}) et inventaire conservés après fermeture/réouverture.`;
  });
}
