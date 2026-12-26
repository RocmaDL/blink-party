import { jouerAvecSession, lancerNavigateur, ouvrirTele, ouvrirTelephone, passerIntroduction } from "../outils.mjs";

// La carte graphique lâche en pleine partie. Une fois : le plateau revient tout de suite. Deux fois de suite : Chrome refuse la
// 3D à la page pendant deux minutes ; la télé doit le dire, continuer sans plateau, puis le remettre toute seule, ou dès que
// quelqu’un recharge la page. Chaque cas a son navigateur : le rechargement lève le refus pour toutes les pages du site.

const REFUS_MAX_MS = 200_000;

const pret = (page, delai) => page.waitForFunction(() => window.__plateauTele?.pret === true, undefined, { timeout: delai });
const secondes = (depuis) => Math.round((Date.now() - depuis) / 1000);
const avancee = (tele) => tele.evaluate(() => window.__plateauTele.lots);

/** Ouvre une partie, fait lâcher la carte graphique deux fois, et attend le message. `suite` reçoit la télé sans plateau. */
async function partieSans3D(cas, suite) {
  const browser = await lancerNavigateur();
  try {
    await jouerAvecSession(`panne-3d-${cas}`, browser, async (s) => {
      const { page: tele, code } = await ouvrirTele(s);
      const { page: tel } = await ouvrirTelephone(s, code, "Capitaine");
      for (let i = 0; i < 2; i += 1) await tel.getByRole("button", { name: "Ajouter un bot" }).click();
      await tel.getByRole("button", { name: "Lancer la partie" }).click();
      await passerIntroduction(tel);
      await tele.waitForFunction(() => window.__plateauTele?.etat?.phase === "tour_joueur", undefined, { timeout: 90_000 });
      await pret(tele, 60_000);

      const cdp = await browser.newBrowserCDPSession();
      const lacher = async () => {
        await cdp.send("Browser.crashGpuProcess");
        await tele.waitForFunction(() => window.__plateauTele?.pret === false, undefined, { timeout: 10_000 });
        return Date.now();
      };
      const premiere = await lacher();
      await pret(tele, 60_000);
      const retourCourt = secondes(premiere);

      const seconde = await lacher();
      const message = tele.getByText("Le plateau redémarre", { exact: true });
      await message.waitFor({ timeout: 30_000 }).catch(async () => {
        await s.capture(tele, "message-absent");
        const vu = await tele.evaluate(() => ({
          phase: window.__plateauTele.etat.phase,
          pret: window.__plateauTele.pret,
          erreurs: window.__plateauTele.erreurs,
          texte: document.body.innerText.replace(/\s+/g, " ").slice(0, 300),
        }));
        throw new Error(`La télé ne dit pas que le plateau redémarre : ${JSON.stringify(vu)}`);
      });
      await s.capture(tele, "sans-3d");
      const retour = await suite(s, tele, seconde);
      if (await message.count()) throw new Error("Le message de panne est resté à l’écran.");

      // De retour, le plateau joue ce qui arrive maintenant, pas les minutes passées.
      const depuis = Date.now();
      await tele.waitForFunction((t) => {
        const d = window.__plateauTele;
        return d.finis.some((id) => d.envoyesA[id] > t);
      }, depuis, { timeout: 60_000 });
      await s.capture(tele, "retour-3d");
      return `retour en ${retourCourt} s après une panne ; après deux, ${retour} ; un nouvel événement joué ${secondes(depuis)} s plus tard`;
    });
  } finally {
    await browser.close();
  }
}

export async function executer() {
  const essais = await Promise.allSettled([
    partieSans3D("attendre", async (_s, tele, seconde) => {
      const avant = await avancee(tele);
      await pret(tele, REFUS_MAX_MS);
      if (await avancee(tele) === avant) throw new Error("La partie n’a pas avancé pendant la panne.");
      return `retour tout seul en ${secondes(seconde)} s`;
    }),
    partieSans3D("recharger", async (_s, tele) => {
      const depuis = Date.now();
      await tele.reload({ waitUntil: "domcontentloaded" });
      await pret(tele, 45_000);
      return `retour ${secondes(depuis)} s après avoir rechargé la page`;
    }),
  ]);
  const rates = essais.filter((e) => e.status === "rejected").map((e) => e.reason?.message ?? String(e.reason));
  if (rates.length) throw new Error(rates.join("\n"));
}
