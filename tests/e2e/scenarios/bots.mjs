import { jouerAvecSession, ouvrirTele, ouvrirTelephone, miniJeuCommence, piloterTour } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("bots", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const capitaine = await ouvrirTelephone(s, code, "CapitaineBot");
    await s.capture(tele, "lobby");
    await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await tele.getByText("CapitaineBot").waitFor();
    // Le lobby refait n’affiche plus d’étiquette « bot » : on vérifie l’état public de la télé.
    await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.filter((j) => j.estBot).length === 2, { timeout: 30_000 });
    await s.capture(tele, "lobby-avec-bots");
    await capitaine.page.getByRole("button", { name: "Lancer la partie" }).click();
    await capitaine.page.getByRole("heading", { name: "Dé d’ordre" }).waitFor({ timeout: 30_000 });
    // Un tour complet de déplacements s’achève sur le mini-jeu : le Capitaine y voit « Ton estimation » ou « Ton indice ».
    const tour = await piloterTour(s, tele, [capitaine], async () =>
      miniJeuCommence(capitaine.page),
    { delai: 8 * 60 * 1000, capturePhases: true });
    await s.capture(tele, "tour-termine");
    return `2 bots ; tour complet en ${Math.round(tour.dureeMs / 1000)} s`;
  });
}
