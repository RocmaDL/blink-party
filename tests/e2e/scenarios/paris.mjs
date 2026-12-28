// Les paris sur le dé des autres, sur de vrais téléphones : rien avant leur ouverture, puis la mise offerte à zéro pièce, le
// jeton « Tout », le dé qui attend, et surtout l’ordre des écrans : aucun téléphone ne donne le résultat avant l’arrêt du dé à
// la télé. Serveur à part (serveur-prive.mjs) ; l’outil de secours ne sert qu’à régler les bourses.
import { CHOIX, doitParier, jouerAction, jouerAvecSession, ouvrirTele, ouvrirTelephone, parier, passerIntroduction } from "../outils.mjs";
import { demarrerServeurPrive } from "../serveur-prive.mjs";

/** Dés pariés : deux tours de table à trois. */
const DES = 6;
/** Les paris s’ouvrent au deuxième tour. Un tour de réserve : l’événement « Un dé pour tous » en prive un de paris. */
const TOURS = 4;
const ATTENTE = 90_000;
/** Le dé s’arrête à la télé avant 65 % de ses 3 s, et il reste immobile au moins une seconde. */
const ARRET_MIN_MS = 1_500;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const verifier = (vrai, phrase) => { if (!vrai) throw new Error(phrase); };

export async function executer(browser) {
  const serveur = await demarrerServeurPrive({ toursMax: TOURS });
  try {
    await jouerAvecSession("paris", browser, (s) => jouer(s, serveur));
  } catch (e) {
    throw new Error(`${e instanceof Error ? e.message : e}\nJournal du serveur :\n${serveur.journal().slice(-1200)}`);
  } finally {
    await serveur.arreter();
  }
}

async function jouer(s, { port, secours }) {
  s.portServeur = port;
  const { page: tele, code } = await ouvrirTele(s);
  const telephones = [];
  for (const nom of ["Rose", "Lucie", "Wilhelmina-W"]) telephones.push(await ouvrirTelephone(s, code, nom));
  await telephones[0].page.getByRole("button", { name: "Lancer la partie" }).click();
  await passerIntroduction(telephones);

  const etat = () => tele.evaluate(() => window.__plateauTele?.etat ?? null);
  const onglet = (t) => t.page.getByRole("tab", { name: /^Paris/ });
  const bourse = async (pseudo) => (await etat()).joueurs.find((j) => j.pseudo === pseudo).pieces;
  const photo = (nom) => tele.screenshot({ path: `${s.dossier}/${nom}.png`, timeout: 60_000 }).catch(() => undefined);

  /**
   * Les instants sont relevés par les pages : le départ du dé à la télé, l’arrivée du résultat au téléphone. L’essai, lui, peut
   * être en train d’attendre l’autre parieur.
   */
  const armer = (cle, t) => Promise.all([
    tele.evaluate((c) => {
      clearInterval(window.__guetDe);
      window.__departDe = null;
      window.__guetDe = setInterval(() => {
        const vu = window.__plateauTele?.etat;
        if (!vu || (`${vu.tour}:${vu.joueurActifId}` === c && (vu.etape === "annonce" || vu.etape === "choix"))) return;
        window.__departDe = Date.now();
        clearInterval(window.__guetDe);
      }, 20);
    }, cle),
    t.page.evaluate(() => {
      window.__guetResultat?.disconnect();
      window.__resultat = null;
      const lire = () => {
        const carton = document.querySelector(".resultat-pari");
        if (!carton) return;
        window.__resultat = { a: Date.now(), texte: carton.innerText.replace(/\s+/g, " ").trim() };
        window.__guetResultat.disconnect();
      };
      window.__guetResultat = new MutationObserver(lire);
      window.__guetResultat.observe(document.body, { childList: true, subtree: true });
    }),
  ]);

  let ferme = 0;
  /** Le prochain tour à parier dont le dé n’est pas parti. Tout le reste se joue : les tours sans pari en entier, dé compris. */
  async function prochainDe(dernier) {
    const limite = Date.now() + 4 * ATTENTE;
    while (Date.now() < limite) {
      const e = await etat();
      const cle = `${e?.tour}:${e?.joueurActifId}`;
      const ouverts = e?.plateau.nouveautes?.includes("paris") && e.evenement?.id !== "un_de_pour_tous";
      if (e?.phase === "tour_joueur" && ouverts && cle !== dernier && (e.etape === "annonce" || e.etape === "choix")) return { cle, e };
      if (e?.phase === "tour_joueur" && !e.plateau.nouveautes?.includes("paris")) {
        ferme++;
        for (const t of telephones) verifier(!await doitParier(t.page) && !await onglet(t).count(), `${t.pseudo} voit les paris avant leur ouverture.`);
      }
      const vue = await secours("voir");
      if (vue.miniJeu) await secours("passer", { facon: "sauter" }).catch(() => undefined);
      for (let i = 0; i < telephones.length; i++) await jouerAction(telephones[i].page, i, { sansDe: ouverts && cle !== dernier, sansPari: true }).catch(() => false);
      await pause(200);
    }
    throw new Error("Aucun tour de joueur ne commence.");
  }

  const bilan = [];
  let dernier = "";
  for (let n = 0; n < DES; n++) {
    const { cle, e } = await prochainDe(dernier);
    dernier = cle;
    const actif = telephones.find((t) => t.pseudo === e.joueurs.find((j) => j.id === e.joueurActifId).pseudo);
    const [a, b] = telephones.filter((t) => t !== actif);

    // Des bourses connues : plus rien pour le tout premier pari, puis 20 et 14 pièces dès le deuxième tour de table.
    for (const [t, pieces] of n === 0 ? [[a, 0]] : n >= 3 ? [[a, 20], [b, 14]] : []) {
      const ecart = pieces - await bourse(t.pseudo);
      if (ecart !== 0) await secours("corriger", { joueur: t.pseudo, pieces: ecart });
    }
    for (const t of [a, b]) await t.page.getByRole("button", { name: "Je passe", exact: true }).waitFor({ timeout: ATTENTE });
    verifier(!await doitParier(actif.page), "Le joueur actif peut parier sur son propre dé.");
    for (const t of [a, b]) verifier(!await t.page.getByText("C’est posé").count(), `${t.pseudo} lit « C’est posé » avant d’avoir parié sur ce dé.`);
    await armer(cle, a);
    const avant = { [a.pseudo]: await bourse(a.pseudo), [b.pseudo]: await bourse(b.pseudo) };

    // Un parieur répond, le dé est frappé, il attend l’autre ; puis l’autre répond et le dé part.
    await parier(a.page, CHOIX.grand);
    await a.page.getByText("C’est posé").waitFor({ timeout: 5_000 });
    if (avant[a.pseudo] === 0) await a.page.getByText(/offert/).first().waitFor({ timeout: 5_000 });
    await s.capture(a.page, `${n}-pari-${a.pseudo}`);
    const bouton = actif.page.getByRole("button", { name: "Lancer le dé", exact: true });
    await bouton.waitFor({ timeout: 20_000 });
    await bouton.click();
    if (n === 1) await s.capture(actif.page, `${n}-lanceur-attend`);
    // Les cinq secondes peuvent être passées sur une machine lente : le second parieur a alors manqué ce dé.
    if (n % 3 === 2) await b.page.getByRole("button", { name: "Je passe", exact: true }).click({ timeout: 5_000 }).catch(() => undefined);
    else await parier(b.page, CHOIX.petit, { tout: n >= 3 }).catch(() => undefined);
    await tele.waitForFunction(() => window.__plateauTele.etat.etape !== "choix", undefined, { timeout: 15_000, polling: 50 });
    const lireResultat = async (t) => {
      const lu = await (await t.page.waitForFunction(() => window.__resultat, undefined, { timeout: 15_000, polling: 50 })).jsonValue();
      return { apres: lu.a - await tele.evaluate(() => window.__departDe), texte: lu.texte };
    };
    const photos = (async () => {
      if (n < 3) return;
      await photo(`${n}-de-roule`);
      await tele.waitForFunction(() => window.__plateauTele.etat.etape !== "de", undefined, { timeout: 15_000, polling: 50 });
      await pause(400);
      await photo(`${n}-gains`);
    })();
    const vu = await lireResultat(a);
    verifier(vu.apres >= ARRET_MIN_MS, `Le téléphone donne le résultat ${vu.apres} ms après le départ du dé, avant la télé.`);
    await s.capture(a.page, `${n}-resultat-${a.pseudo}`);
    await photos;
    verifier(/^(Bien vu|Raté)/.test(vu.texte), `Résultat inattendu : « ${vu.texte} ».`);
    const gagne = vu.texte.startsWith("Bien vu");
    const fin = await bourse(a.pseudo);
    // Le premier parieur mise 5 (son réglage de départ, retrouvé même après un « Tout »), ou tout ce qu’il a s’il a moins ; à zéro
    // pièce, une mise de 1 offerte.
    const mise = Math.min(5, avant[a.pseudo]);
    const attendu = avant[a.pseudo] === 0 ? [gagne ? 1 : 0] : [gagne ? avant[a.pseudo] + mise : avant[a.pseudo] - mise];
    if (gagne) attendu.push(attendu[0] + 3); // la série a pu payer
    verifier(attendu.includes(fin), `${a.pseudo} avait ${avant[a.pseudo]}, a ${gagne ? "gagné" : "perdu"} et se retrouve avec ${fin} (attendu : ${attendu.join(" ou ")}).`);
    // Le résultat s’efface tout seul, l’onglet est resté ouvert dessous.
    await a.page.locator(".resultat-pari").waitFor({ state: "detached", timeout: 8_000 });
    verifier(await a.page.locator(".pari").count() > 0, "L’onglet « Paris » s’est refermé après le résultat.");
    bilan.push(`${gagne ? "+" : "−"} à ${(vu.apres / 1000).toFixed(1)} s`);
  }
  verifier(ferme > 0, "Le premier tour devait se jouer sans pari.");
  return `${DES} dés pariés (${bilan.join(", ")}), aucun résultat au téléphone avant la télé`;
}
