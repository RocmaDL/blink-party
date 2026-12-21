import { jouerAvecSession, ouvrirTele, ouvrirTelephone, piloterTour, passerIntroduction } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("partie-complete", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const telephones = [];
    for (const nom of ["ÉtoileUne", "ÉtoileDeux", "ÉtoileTrois"]) {
      telephones.push(await ouvrirTelephone(s, code, nom));
    }
    await s.capture(tele, "lobby-trois-joueurs");
    await telephones[0].page.getByRole("button", { name: "Lancer la partie" }).click();
    // Tour par tour : la Télé n’affiche plus « Tour n / N » ; le serveur est lancé avec BLINK_TOURS_MAX=2.
    const total = Number(process.env.E2E_TOURS ?? 2);
    await passerIntroduction(telephones[0].page);
    await telephones[0].page.getByRole("heading", { name: "Dé d’ordre" }).waitFor({ timeout: 30_000 });

    const categoriesFilantes = new Set();
    // Les Blinks filants ne durent que quelques secondes : un observateur dans la page les relève en continu
    // (un sondage toutes les quelques secondes les ratait sur une machine chargée).
    await tele.evaluate(() => {
      window.__filants = [];
      const relever = () => {
        const t = document.querySelector(".filant__titre")?.textContent?.trim();
        if (t && !window.__filants.includes(t)) window.__filants.push(t);
      };
      new MutationObserver(relever).observe(document.body, { childList: true, subtree: true, characterData: true });
      relever();
    });
    const fin = await piloterTour(s, tele, telephones, async (texte) => {
      for (const categorie of await tele.evaluate(() => window.__filants ?? []).catch(() => [])) {
        if (!/^Les Blinks filants/.test(categorie)) categoriesFilantes.add(categorie);
      }
      return /L’Étoile de la soirée/.test(texte);
    }, { delai: Math.max(12 * 60 * 1000, total * 3 * 60 * 1000), capturePhases: true });
    await s.capture(tele, "podium");
    await s.capture(telephones[0].page, "rang-final");
    const texte = await tele.locator("body").textContent();
    if (!/L’Étoile de la soirée/.test(texte)) throw new Error("Le podium final n’a pas été affiché.");
    const classement = await tele.locator(".marche").evaluateAll((marches) => marches.map((marche) => ({
      pseudo: marche.querySelector(".marche__nom")?.textContent?.trim() ?? "",
      rang: Number(marche.querySelector(".marche__bloc")?.textContent?.trim() ?? 0),
    })));
    const pseudosClassement = classement.map((joueur) => joueur.pseudo);
    const manquants = telephones.map((t) => t.pseudo).filter((pseudo) => !pseudosClassement.includes(pseudo));
    if (manquants.length || pseudosClassement.length !== telephones.length) {
      throw new Error(`Classement final incomplet : ${pseudosClassement.join(", ") || "vide"} ; absents : ${manquants.join(", ") || "aucun"}.`);
    }
    const rangs = classement.map((joueur) => joueur.rang);
    if (new Set(rangs).size !== telephones.length || rangs.some((rang) => rang < 1 || rang > telephones.length)) {
      throw new Error(`Rangs finaux invalides : ${rangs.join(", ")}.`);
    }
    const premier = classement.find((joueur) => joueur.rang === 1);
    if (!premier || !texte.includes(`L’Étoile de la soirée, c’est ${premier.pseudo}`)) {
      throw new Error(`L’annonce de l’Étoile ne correspond pas au classement final (${premier?.pseudo ?? "aucun premier"}).`);
    }
    // Sur une partie courte, une seule catégorie peut être éligible (« Roi des mini-jeux » exige deux victoires).
    if (categoriesFilantes.size < 1) throw new Error(`Aucune catégorie de Blinks filants observée (${[...categoriesFilantes].join(", ") || "aucun"}).`);
    return `partie complète (${total} tours) en ${Math.round(fin.dureeMs / 1000)} s ; classement vérifié ; catégories filantes : ${[...categoriesFilantes].join(" / ")}`;
  });
}
