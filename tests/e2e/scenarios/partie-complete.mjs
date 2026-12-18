import { attendreTour, jouerAvecSession, ouvrirTele, ouvrirTelephone, piloterTour } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("partie-complete", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const telephones = [];
    for (const nom of ["ÉtoileUne", "ÉtoileDeux", "ÉtoileTrois"]) {
      telephones.push(await ouvrirTelephone(s, code, nom));
    }
    await s.capture(tele, "lobby-trois-joueurs");
    await telephones[0].page.getByRole("button", { name: "Lancer la partie" }).click();
    await attendreTour(tele, 1);
    const total = Number(((await tele.locator(".jeu__tour").textContent()) ?? "").match(/\/\s*(\d+)/)?.[1] ?? 0);
    if (total > 2) console.warn(`  AVERTISSEMENT partie-complete : ${total} tours configurés ; pour une validation rapide, lancer le serveur avec BLINK_TOURS_MAX=2.`);
    if (total < 1) throw new Error("Nombre de tours introuvable sur l’écran Télé.");

    const categoriesFilantes = new Set();
    const fin = await piloterTour(s, tele, telephones, async (texte) => {
      const categorie = await tele.locator(".filant__titre").innerText().catch(() => "");
      if (categorie && !/Les Blinks filants arrivent/.test(categorie)) categoriesFilantes.add(categorie);
      return /L’Étoile de la soirée/.test(texte);
    }, { delai: Math.max(12 * 60 * 1000, total * 3 * 60 * 1000), capturePhases: true });
    await s.capture(tele, "podium");
    await s.capture(telephones[0].page, "rang-final");
    const texte = await tele.locator("body").innerText();
    if (!/L’Étoile de la soirée/.test(texte)) throw new Error("Le podium final n’a pas été affiché.");
    const manquants = telephones.map((t) => t.pseudo).filter((pseudo) => !texte.includes(pseudo));
    if (manquants.length) throw new Error(`Joueurs absents du classement final : ${manquants.join(", ")}.`);
    if (categoriesFilantes.size < 2) throw new Error(`Moins de deux Blinks filants observés (${[...categoriesFilantes].join(", ") || "aucun"}).`);
    return `partie complète (${total} tours) en ${Math.round(fin.dureeMs / 1000)} s ; podium et catégories filantes : ${[...categoriesFilantes].join(" / ")}`;
  });
}
