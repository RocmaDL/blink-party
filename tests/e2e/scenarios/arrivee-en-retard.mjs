import { jouerAvecSession, miniJeuCommence, ouvrirTele, ouvrirTelephone, piloterTour, passerIntroduction, toursDeLaPartie } from "../outils.mjs";

export async function executer(browser) {
  await jouerAvecSession("arrivee-en-retard", browser, async (s) => {
    const { page: tele, code } = await ouvrirTele(s);
    const telephones = [];
    for (const nom of ["Premier", "Deuxieme", "Troisieme"]) telephones.push(await ouvrirTelephone(s, code, nom));
    await telephones[0].page.getByRole("button", { name: "Lancer la partie" }).click();
    await passerIntroduction(telephones);
    const total = await toursDeLaPartie(tele);
    // Fin du premier tour de déplacements : le mini-jeu commence.
    await piloterTour(s, tele, telephones, miniJeuCommence, { delai: 12 * 60 * 1000 });
    const pseudoTardif = "ArriveeTard";
    const tardif = await ouvrirTelephone(s, code, pseudoTardif);
    // Le joueur tardif entre en jeu à la manche suivante : la télé ne l’affiche à l’écran (cartes Godot, mini-jeu)
    // qu’à ce moment. On vérifie donc son arrivée dans l’état public reçu par la télé.
    await tele.waitForFunction((nom) => window.__plateauTele?.etat?.joueurs?.some((j) => j.pseudo === nom), pseudoTardif, { timeout: 30_000 });
    await s.capture(tele, "tour-2-arrivee");
    await s.capture(tardif.page, "telephone-arrive-tard");
    const ecran = await tardif.page.locator("body").textContent();
    if (!ecran.includes(pseudoTardif)) throw new Error("Le quatrième joueur n’apparaît pas sur son téléphone.");
    return `joueur tardif admis au tour 2 (${total} tours annoncés)`;
  });
}
