import { attendreTour, jouerAvecSession, ouvrirTele, ouvrirTelephone, piloterTour } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("bots", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const capitaine = await ouvrirTelephone(s, code, "CapitaineBot");
    await s.capture(tele, "lobby");
    await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
    await tele.getByText("CapitaineBot").waitFor();
    await tele.getByText("bot", { exact: true }).first().waitFor();
    await s.capture(tele, "lobby-avec-bots");
    await capitaine.page.getByRole("button", { name: "Lancer la partie" }).click();
    await attendreTour(tele, 1);
    const tour = await piloterTour(s, tele, [capitaine], async (_texte, p) => {
      const n = Number((await p.locator(".jeu__tour").textContent().catch(() => "")).match(/Tour\s+(\d+)/)?.[1] ?? 0);
      return n >= 2;
    }, { delai: 8 * 60 * 1000, capturePhases: true });
    await s.capture(tele, "tour-termine");
    return `2 bots ; tour complet en ${Math.round(tour.dureeMs / 1000)} s`;
  });
}
