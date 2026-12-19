import { jouerAvecSession, ouvrirTele, ouvrirTelephone } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("capitaine-part", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const ancien = await ouvrirTelephone(s, code, "AncienCap");
    const suivant = await ouvrirTelephone(s, code, "Suivant");
    await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.some((j) => j.pseudo === "AncienCap"), { timeout: 60_000 });
    await s.capture(tele, "avant-depart");
    await ancien.page.close();
    await suivant.page.getByRole("button", { name: "Ajouter un bot" }).waitFor({ timeout: 90_000 }); // délai de grâce du Capitaine : 60 s
    await s.capture(suivant.page, "nouveau-capitaine");
    const cap = await suivant.page.locator(".bp-entete").innerText().catch(() => "");
    if (!cap.includes("Suivant")) throw new Error("Le rôle Capitaine n’est pas passé au joueur resté connecté.");
    return "Capitaine déconnecté ; nouveau Capitaine visible sur le téléphone.";
  });
}
