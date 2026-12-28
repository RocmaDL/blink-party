import { jouerAvecSession, ouvrirTele, ouvrirTelephone, piloterTour, passerIntroduction, sauterMiniJeu, toursDeLaPartie } from "../outils.mjs";

/** Le temps que le podium 3D couronne l’Étoile et que le QR code des souvenirs s’affiche (8,5 s après l’arrivée de la page). */
const ATTENTE_PODIUM_MS = 14_000;

export async function executer(browser, serveur) {
  // E2E_SAUTER_MINI_JEUX=1, avec un serveur privé : ses mini-jeux sont passés, pour vérifier le plateau et la fin en quelques minutes.
  const sauter = process.env.E2E_SAUTER_MINI_JEUX === "1";
  if (sauter && !serveur) throw new Error("E2E_SAUTER_MINI_JEUX demande un serveur privé : ajoute E2E_SERVEUR_PRIVE=3.");
  await jouerAvecSession("partie-complete", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const telephones = [];
    for (const nom of ["ÉtoileUne", "ÉtoileDeux", "ÉtoileTrois"]) {
      telephones.push(await ouvrirTelephone(s, code, nom));
    }
    await s.capture(tele, "lobby-trois-joueurs");
    await telephones[0].page.getByRole("button", { name: "Lancer la partie" }).click();
    await passerIntroduction(telephones);
    const total = await toursDeLaPartie(tele);

    const categoriesFilantes = new Set();
    // Les Blinks filants ne durent que quelques secondes : un observateur dans la page les relève en continu
    // (un sondage toutes les quelques secondes les ratait sur une machine chargée).
    // Il revient après un rechargement de la page (le site de développement recharge quand un fichier change) et garde ce
    // qu’il a déjà vu.
    const observer = () => {
      window.__filants = JSON.parse(sessionStorage.getItem("e2e.filants") ?? "[]");
      const relever = () => {
        const t = document.querySelector(".filant__titre")?.textContent?.trim();
        if (!t || window.__filants.includes(t)) return;
        window.__filants.push(t);
        sessionStorage.setItem("e2e.filants", JSON.stringify(window.__filants));
      };
      new MutationObserver(relever).observe(document, { childList: true, subtree: true, characterData: true });
      relever();
    };
    await tele.addInitScript(observer);
    await tele.evaluate(observer);
    const fin = await piloterTour(s, tele, telephones, async (texte) => {
      if (sauter) await sauterMiniJeu(serveur, code);
      for (const categorie of await tele.evaluate(() => window.__filants ?? []).catch(() => [])) {
        if (!/^Les Blinks filants/.test(categorie)) categoriesFilantes.add(categorie);
      }
      return /L’Étoile de la soirée/.test(texte);
    }, { delai: Math.max(12 * 60 * 1000, total * 11 * 60 * 1000), capturePhases: true });
    // Le texte du podium arrive avant son image : le voile se lève, les pions montent, puis le QR code des souvenirs se pose.
    await tele.waitForTimeout(ATTENTE_PODIUM_MS);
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
    // Toujours trois Blinks filants, même dans une partie courte. Sans les mini-jeux, presque aucune catégorie n’a de quoi être tirée.
    if (sauter ? categoriesFilantes.size < 1 || categoriesFilantes.size > 3 : categoriesFilantes.size !== 3) throw new Error(`${categoriesFilantes.size} catégorie(s) de Blinks filants vue(s) au lieu de 3 (${[...categoriesFilantes].join(", ") || "aucune"}).`);
    return `partie complète (${total} tours${sauter ? ", mini-jeux sautés" : ""}) en ${Math.round(fin.dureeMs / 1000)} s ; classement vérifié ; catégories filantes : ${[...categoriesFilantes].join(" / ")}`;
  });
}
