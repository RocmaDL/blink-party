// Du lobby au dé d’ordre : le film « Le but du jeu », que l’on passe quand tout le monde a voté, puis « Qui commence ? », sans
// limite de temps. Seconde partie : personne ne vote, le vrai film se joue jusqu’au bout, puis s’efface tout seul.
import { jouerAction, jouerAvecSession, ouvrirTele, ouvrirTelephone, priverDeFilms, quiCommence, voterPasser } from "../outils.mjs";

const NBSP = "\u00A0";
const FILM = "Le but du jeu";
const verifier = (vrai, phrase) => { if (!vrai) throw new Error(phrase); };

/** Lobby avec le Capitaine, un second humain et un bot, partie lancée, film du début à l’écran. */
async function lancer(s, { film = false } = {}) {
  const { ctx, page: tele, code } = await ouvrirTele(s);
  if (!film) await priverDeFilms(ctx);
  const capitaine = await ouvrirTelephone(s, code, "Capitaine");
  const joueur = await ouvrirTelephone(s, code, "Lucie");
  await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
  await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.length === 3, undefined, { timeout: 30_000 });
  await capitaine.page.getByRole("button", { name: "Lancer la partie" }).click();
  for (const { page } of [capitaine, joueur]) await page.getByRole("heading", { name: FILM, exact: true }).waitFor({ timeout: 30_000 });
  return { tele, capitaine, joueur };
}

/** Rien ne défile sur l’écran du téléphone : ni le document, ni aucune boîte qui le pourrait, quel que soit son nom. */
async function verifierSansDefilement(page, etiquette) {
  const exces = await page.evaluate(() => {
    const boites = [...document.querySelectorAll("body *")].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY));
    return Math.max(...[document.documentElement, ...boites].map((b) => b.scrollHeight - b.clientHeight));
  });
  verifier(exces <= 0, `${etiquette} : l’écran défile de ${exces} px.`);
}

const etat = (tele) => tele.evaluate(() => window.__plateauTele.etat);

export async function executer(browser) {
  await jouerAvecSession("introduction", browser, async (s) => {
    const { tele, capitaine, joueur } = await lancer(s);

    // 1. Le film : un seul vote ne suffit pas, le bot ne compte pas, le second vote passe.
    verifier(await voterPasser(joueur.page), "Un joueur ordinaire ne peut pas voter « Passer ».");
    await joueur.page.getByRole("button", { name: `Tu as voté, 1${NBSP}/${NBSP}2` }).waitFor({ timeout: 5_000 });
    await tele.locator(".presentation__passer", { hasText: `1${NBSP}/${NBSP}2` }).waitFor({ timeout: 5_000 });
    verifier((await etat(tele)).presentation?.id === "intro", "Un seul vote sur deux a suffi à passer le film.");
    await Promise.all([s.capture(tele, "1-film-tele"), s.capture(joueur.page, "1-film-joueur"), s.capture(capitaine.page, "1-film-capitaine")]);
    await verifierSansDefilement(joueur.page, "Film (joueur)");
    verifier(await voterPasser(capitaine.page), "Le Capitaine ne peut pas voter « Passer ».");

    // 2. Le dé d’ordre : plus de film, et aucun compte à rebours. Celui qui a lancé attend l’autre.
    await tele.getByRole("heading", { name: `Qui commence${NBSP}?` }).waitFor({ timeout: 15_000 });
    await tele.locator(".presentation").waitFor({ state: "detached", timeout: 10_000 });
    const de = (t) => t.page.getByRole("button", { name: "Lancer le dé d’ordre" });
    await de(joueur).waitFor({ timeout: 10_000 });
    await s.capture(tele, "2-ordre-tele-0");
    await s.capture(joueur.page, "2-de-neutre");
    await verifierSansDefilement(joueur.page, "Qui commence ? (joueur)");
    await de(joueur).click();
    await joueur.page.getByLabel(/^Ton dé\s: \d$/).waitFor({ timeout: 10_000 });
    await s.capture(joueur.page, "2-de-obtenu");
    await tele.locator(".intro__carte--pret").first().waitFor({ timeout: 10_000 });
    await s.capture(tele, "2-ordre-tele-1");
    await tele.waitForTimeout(5_000);
    const { phase, phaseFinA } = await etat(tele);
    verifier(phase === "ordre_passage" && phaseFinA === null, `Le dé d’ordre devait attendre le Capitaine sans limite de temps (phase ${phase}, fin ${phaseFinA}).`);
    await de(capitaine).click();

    // 3. Ma place, une fois tous les dés lancés. Une égalité fait relancer les ex æquo.
    const place = joueur.page.getByText(/^Tu joues en (premier|\de position)/).first();
    for (const limite = Date.now() + 60_000; !await place.count();) {
      verifier(Date.now() < limite, "La place dans l’ordre de passage ne s’est jamais affichée.");
      for (const { page } of [joueur, capitaine]) await jouerAction(page, 0, { sansDe: true }).catch(() => false);
      await joueur.page.waitForTimeout(200);
    }
    await s.capture(joueur.page, "3-position");
    return "film passé à deux votes sur deux, dé d’ordre sans limite de temps, place annoncée";
  });

  await jouerAvecSession("introduction-sans-vote", browser, async (s) => {
    const { tele, joueur } = await lancer(s, { film: true });
    const debut = Date.now();
    const lecture = await tele.waitForFunction(() => {
      const v = document.querySelector(".presentation video");
      return v && v.videoWidth > 0 && v.currentTime > 6 ? { duree: v.duration, muet: v.muted } : null;
    }, undefined, { timeout: 40_000 }).then((h) => h.jsonValue());
    verifier(!lecture.muet, "Le film se joue sans sa voix.");
    await Promise.all([s.capture(tele, "4-film-en-cours"), s.capture(joueur.page, "4-film-joueur")]);
    await quiCommence(joueur.page).waitFor({ timeout: 60_000 });
    await tele.getByRole("heading", { name: `Qui commence${NBSP}?` }).waitFor({ timeout: 15_000 });
    const secondes = Math.round((Date.now() - debut) / 1000);
    verifier(secondes >= lecture.duree - 3, `Le film de ${Math.round(lecture.duree)} s a été coupé au bout de ${secondes} s.`);
    return `sans aucun vote, le film de ${Math.round(lecture.duree)} s se joue en entier, puis laisse la place au dé d’ordre (${secondes} s)`;
  });
}
