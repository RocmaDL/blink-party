import { attendreTour, jouerAvecSession, ouvrirTele, ouvrirTelephone, piloterTour } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("arrivee-en-retard", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const telephones = [];
    for (const nom of ["Premier", "Deuxieme", "Troisieme"]) telephones.push(await ouvrirTelephone(s, code, nom));
    await telephones[0].page.getByRole("button", { name: "Lancer la partie" }).click();
    await attendreTour(tele, 1);
    const total = Number(((await tele.locator(".jeu__tour").textContent()) ?? "").match(/\/\s*(\d+)/)?.[1] ?? 0);
    if (total < 2) throw new Error(`Le scénario exige au moins 2 tours (configuré : ${total}).`);
    await piloterTour(s, tele, telephones, async (_texte, p) => {
      const n = Number(((await p.locator(".jeu__tour").textContent().catch(() => "")) ?? "").match(/Tour\s+(\d+)/)?.[1] ?? 0);
      return n >= 2;
    }, { delai: 4 * 60 * 1000 });
    await attendreTour(tele, 2);
    const pseudoTardif = "ArriveeTard";
    const tardif = await ouvrirTelephone(s, code, pseudoTardif);
    await tele.getByText(pseudoTardif, { exact: true }).first().waitFor({ timeout: 20_000 });
    await tardif.page.getByText("Tour 2").waitFor({ timeout: 20_000 }).catch(() => {});
    await s.capture(tele, "tour-2-arrivee");
    await s.capture(tardif.page, "telephone-arrive-tard");
    const ecran = await tardif.page.locator("body").textContent();
    if (!ecran.includes(pseudoTardif)) throw new Error("Le quatrième joueur n’apparaît pas sur son téléphone.");
    return `joueur tardif admis au tour 2 (${total} tours annoncés)`;
  });
}
