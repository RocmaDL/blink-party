// Les dessins de la partie, du mini-jeu au téléphone : une partie d’un tour, avec « Trait pour trait », jusqu’au QR code du podium.
import { BASE, jouerAvecSession, ouvrirTele, ouvrirTelephone, passerIntroduction, piloterTour } from "../outils.mjs";
import { demarrerServeurPrive } from "../serveur-prive.mjs";

export async function executer(browser) {
  const serveur = await demarrerServeurPrive({ toursMax: 1, miniJeu: "trait-pour-trait" });
  try {
    await jouerAvecSession("souvenirs", browser, async (s) => {
      s.portServeur = serveur.port;
      const { page: tele, code } = await ouvrirTele(s);
      const capitaine = await ouvrirTelephone(s, code, "Capitaine");
      // Deux bots : eux dessinent vraiment, il y a donc toujours des souvenirs à la fin.
      for (let i = 0; i < 2; i++) await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
      await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.filter((j) => j.estBot).length === 2, { timeout: 30_000 });
      await capitaine.page.getByRole("button", { name: "Lancer la partie" }).click();
      await passerIntroduction([capitaine]);
      await piloterTour(s, tele, [capitaine], (texte) => /L’Étoile de la soirée/.test(texte), { delai: 20 * 60 * 1000, capturePhases: true });

      const nombre = await tele.evaluate(() => window.__plateauTele?.etat?.souvenirs?.nombre ?? 0);
      if (nombre < 2) throw new Error(`${nombre} souvenir(s) à la fin de la partie, alors que deux bots ont dessiné.`);
      const qr = tele.locator(".qr-souvenirs__code");
      await tele.waitForFunction(() => {
        const cadre = document.querySelector(".qr-souvenirs");
        return cadre && getComputedStyle(cadre).opacity === "1" && cadre.querySelector("svg");
      }, undefined, { timeout: 30_000 });
      await tele.waitForTimeout(2_000);
      await s.capture(tele, "podium-et-qr");
      await s.capture(capitaine.page, "rang-final");

      // L’adresse du QR code est celle que la télé donne au Wi-Fi ; l’essai garde son chemin et l’ouvre sur le site qu’il teste.
      const adresse = ((await qr.getAttribute("aria-label")) ?? "").match(/https?:\S+/)?.[0];
      if (!adresse) throw new Error("Le QR code ne dit pas l’adresse de l’album.");
      const visiteur = await s.contexte({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
      const album = s.suivre(await visiteur.newPage(), "album");
      await album.goto(`${BASE}${new URL(adresse).pathname}`, { waitUntil: "domcontentloaded" });
      await album.getByRole("heading", { name: "Nos souvenirs" }).waitFor({ timeout: 30_000 });
      const images = await album.locator(".souvenirs__liste > li").count();
      if (images !== nombre) throw new Error(`L’album montre ${images} image(s), la partie en a gardé ${nombre}.`);
      await s.capture(album, "album");

      // Sans menu de partage, le téléphone télécharge l’image : elle doit être un vrai PNG.
      await album.evaluate(() => Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }));
      const [telechargement] = await Promise.all([album.waitForEvent("download", { timeout: 20_000 }), album.locator(".souvenir__garder").first().click()]);
      const morceaux = [];
      for await (const m of await telechargement.createReadStream()) morceaux.push(m);
      const png = Buffer.concat(morceaux);
      if (png.subarray(1, 4).toString() !== "PNG" || png.length < 2_000) throw new Error(`Image enregistrée invalide (${png.length} octets).`);
      return `${nombre} dessins dans l’album ouvert par le QR code ; « ${telechargement.suggestedFilename()} » enregistré (${Math.round(png.length / 1024)} Ko)`;
    });
  } finally {
    await serveur.arreter();
  }
}
