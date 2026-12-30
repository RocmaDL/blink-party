import { jouerAction, jouerAvecSession, lancerNavigateur, ouvrirTele, ouvrirTelephone, passerIntroduction } from "../outils.mjs";

// La carte graphique lâche en pleine partie. Une fois : le plateau revient tout de suite. Deux fois de suite : Chrome refuse la
// 3D à la page pendant deux minutes ; la télé doit le dire, continuer sans plateau, puis le remettre toute seule, ou dès que
// quelqu’un recharge la page. Chaque cas a son navigateur : le rechargement lève le refus pour toutes les pages du site.

const REFUS_MAX_MS = 200_000;
/** Un lancer de dé dure 3 s. Si le serveur attendait la réponse d’une télé sans plateau, il en durerait 11 (`secours_marge`). */
const DE_MAX_MS = 7000;

const pret = (page, delai) => page.waitForFunction(() => window.__plateauTele?.pret === true, undefined, { timeout: delai });
const secondes = (depuis) => Math.round((Date.now() - depuis) / 1000);
const avancee = (tele) => tele.evaluate(() => window.__plateauTele.lots);

/** Note la durée de chaque étape terminée, vue de la télé. */
const chronometrer = (tele) => tele.evaluate(() => {
  const durees = (window.__etapes = []);
  let etape = null;
  let depuis = 0;
  setInterval(() => {
    const e = window.__plateauTele.etat.etape;
    if (e === etape) return;
    if (etape) durees.push([etape, Date.now() - depuis]);
    etape = e;
    depuis = Date.now();
  }, 50);
});

/** Joue pour ce téléphone jusqu’à `arreter()` : sur le plateau, la partie attend son joueur sans limite de temps. */
function jouerEnFond(page) {
  let fini = false;
  const boucle = (async () => {
    while (!fini) {
      await jouerAction(page).catch(() => false);
      await new Promise((r) => setTimeout(r, 400));
    }
  })();
  return () => {
    fini = true;
    return boucle;
  };
}

/** Ouvre une partie, fait lâcher la carte graphique deux fois, et attend le message. `suite` reçoit la télé sans plateau. */
async function partieSans3D(cas, serveur, suite) {
  const browser = await lancerNavigateur();
  let arreter = async () => undefined;
  try {
    await jouerAvecSession(`panne-3d-${cas}`, browser, async (s) => {
      const { page: tele, code } = await ouvrirTele(s);
      const { page: tel } = await ouvrirTelephone(s, code, "Capitaine");
      for (let i = 0; i < 2; i += 1) await tel.getByRole("button", { name: "Ajouter un bot" }).click();
      await tel.getByRole("button", { name: "Lancer la partie" }).click();
      await passerIntroduction([{ page: tel }]);
      arreter = jouerEnFond(tel);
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
      // Le titre seul s’affiche dès la première seconde de toute panne ; ce conseil, seulement quand elle dure.
      await tele.getByText(/recharge la page/).waitFor({ timeout: 30_000 }).catch(async () => {
        await s.capture(tele, "message-absent");
        const vu = await tele.evaluate(() => ({
          phase: window.__plateauTele.etat.phase,
          pret: window.__plateauTele.pret,
          erreurs: window.__plateauTele.erreurs,
          texte: document.body.innerText.replace(/\s+/g, " ").slice(0, 300),
        }));
        throw new Error(`La télé ne dit pas que la panne dure, ni de recharger la page : ${JSON.stringify(vu)}`);
      });
      await s.capture(tele, "sans-3d");
      const retour = await suite(s, tele, seconde);
      if (await tele.getByText("Le plateau redémarre", { exact: true }).count()) throw new Error("Le message de panne est resté à l’écran.");

      // De retour, le plateau joue ce qui arrive maintenant, pas les minutes passées.
      const depuis = Date.now();
      let miniJeuPasse = false;
      for (;;) {
        const { joue, phase } = await tele.evaluate((t) => {
          const d = window.__plateauTele;
          return { joue: d.finis.some((id) => d.envoyesA[id] > t), phase: d.etat.phase };
        }, depuis);
        if (joue) break;
        // La partie a continué pendant la panne : elle peut en être au mini-jeu, où le plateau n’a rien à jouer pendant 5 minutes.
        if (phase === "mini_jeu" && serveur) {
          await serveur.secours("passer", { partie: code, facon: "sauter" });
          miniJeuPasse = true;
        }
        if (Date.now() - depuis > 60_000) {
          await s.capture(tele, "retour-muet");
          throw new Error(`Le plateau est revenu mais ne joue rien depuis 60 s (phase : ${phase}${miniJeuPasse ? ", mini-jeu passé" : ""}).`);
        }
        await tele.waitForTimeout(1000);
      }
      await s.capture(tele, "retour-3d");
      return `retour en ${retourCourt} s après une panne ; après deux, ${retour} ; un nouvel événement joué ${secondes(depuis)} s plus tard${miniJeuPasse ? " (mini-jeu passé)" : ""}`;
    });
  } finally {
    await arreter();
    await browser.close();
  }
}

export async function executer(_browser, serveur) {
  const essais = await Promise.allSettled([
    partieSans3D("attendre", serveur, async (_s, tele, seconde) => {
      const avant = await avancee(tele);
      await chronometrer(tele);
      await pret(tele, REFUS_MAX_MS);
      const des = (await tele.evaluate(() => window.__etapes)).filter(([etape]) => etape === "de").map(([, ms]) => ms);
      if (await avancee(tele) === avant || des.length === 0) throw new Error("La partie n’a pas avancé pendant la panne.");
      const plusLong = Math.max(...des);
      if (plusLong > DE_MAX_MS) throw new Error(`Sans plateau 3D, le serveur attend une télé qui ne répond pas : un lancer de dé a duré ${plusLong} ms.`);
      return `retour tout seul en ${secondes(seconde)} s, ${des.length} lancer(s) de ${plusLong} ms au plus pendant la panne`;
    }),
    partieSans3D("recharger", serveur, async (_s, tele) => {
      const depuis = Date.now();
      await tele.reload({ waitUntil: "domcontentloaded" });
      await pret(tele, 45_000);
      return `retour ${secondes(depuis)} s après avoir rechargé la page`;
    }),
  ]);
  const rates = essais.filter((e) => e.status === "rejected").map((e) => e.reason?.message ?? String(e.reason));
  if (rates.length) throw new Error(rates.join("\n"));
}
