// Les paris sur le dé des autres, sur de vrais téléphones : la règle à la télé d’abord, la mise offerte à zéro pièce, « Tout
// miser », le dé qui attend, et surtout l’ordre des écrans : aucun téléphone ne donne le résultat avant l’arrêt du dé à la télé.
// Serveur à part (serveur-prive.mjs) ; l’outil de secours ne sert qu’à régler les bourses.
import { jouerAction, jouerAvecSession, ouvrirTele, ouvrirTelephone, passerIntroduction } from "../outils.mjs";
import { demarrerServeurPrive } from "../serveur-prive.mjs";

/** Dés joués : deux tours de table à trois. */
const DES = 6;
const ATTENTE = 90_000;
/** Le dé s’arrête à la télé avant 65 % de ses 3 s, et il reste immobile au moins une seconde. */
const ARRET_MIN_MS = 1_500;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const verifier = (vrai, phrase) => { if (!vrai) throw new Error(phrase); };

export async function executer(browser) {
  const serveur = await demarrerServeurPrive({ toursMax: 3 });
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
  await passerIntroduction(telephones[0].page);

  const etat = () => tele.evaluate(() => window.__plateauTele?.etat ?? null);
  const ecranPari = (t) => t.page.locator(".pari");
  const choisir = (t, nom) => t.page.locator(".pari__choix").getByRole("button", { name: nom }).first().click({ timeout: 10_000 });
  const bourse = async (pseudo) => (await etat()).joueurs.find((j) => j.pseudo === pseudo).pieces;
  const photo = (nom) => tele.screenshot({ path: `${s.dossier}/${nom}.png`, timeout: 60_000 }).catch(() => undefined);

  /** Le prochain tour dont le dé n’est pas parti. Tout le reste se joue, sauf le dé et les paris. */
  async function prochainDe(dernier) {
    const limite = Date.now() + 4 * ATTENTE;
    while (Date.now() < limite) {
      const e = await etat();
      const cle = `${e?.tour}:${e?.joueurActifId}`;
      if (e?.phase === "tour_joueur" && cle !== dernier && (e.etape === "annonce" || e.etape === "choix")) return { cle, e };
      const vue = await secours("voir");
      if (vue.miniJeu) await secours("passer", { facon: "sauter" }).catch(() => undefined);
      for (let i = 0; i < telephones.length; i++) if (!await ecranPari(telephones[i]).count()) await jouerAction(telephones[i].page, i, { sansDe: true }).catch(() => false);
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

    // La toute première fois, la télé explique la règle : aucun téléphone ne demande encore quoi que ce soit.
    if (n === 0 && e.etape === "annonce") {
      await pause(4_500); // l’annonce du joueur (2,5 s), puis la phrase de la règle
      await photo("0-regle-tele");
      verifier((await etat()).etape !== "annonce" || !await ecranPari(a).count(), "Les paris s’ouvrent pendant que la télé explique la règle.");
    }
    // Des bourses connues, dès le deuxième tour de table : 20 et 14 pièces.
    if (n >= 3) {
      for (const [t, pieces] of [[a, 20], [b, 14]]) {
        const ecart = pieces - await bourse(t.pseudo);
        if (ecart !== 0) await secours("corriger", { joueur: t.pseudo, pieces: ecart });
      }
    }
    for (const t of [a, b]) await ecranPari(t).waitFor({ timeout: ATTENTE });
    verifier(!await ecranPari(actif).count(), "Le joueur actif peut parier sur son propre dé.");
    const avant = { [a.pseudo]: await bourse(a.pseudo), [b.pseudo]: await bourse(b.pseudo) };
    if (avant[a.pseudo] === 0) await a.page.getByText("cette mise est offerte").waitFor({ timeout: 5_000 });
    await s.capture(a.page, `${n}-pari-${a.pseudo}`);

    // Un parieur répond, le dé est frappé, il attend l’autre ; puis l’autre répond et le dé part.
    await choisir(a, /^4, 5, 6/);
    await a.page.getByRole("heading", { name: "Regarde la télé" }).waitFor({ timeout: 5_000 });
    const bouton = actif.page.getByRole("button", { name: "Lancer le dé", exact: true });
    await bouton.waitFor({ timeout: 20_000 });
    await bouton.click();
    if (n === 1) await s.capture(actif.page, `${n}-lanceur-attend`);
    if (n % 3 === 2) await b.page.getByRole("button", { name: "Je passe" }).click({ timeout: 5_000 }).catch(() => undefined);
    else {
      if (n >= 3) await b.page.getByRole("button", { name: "Tout miser" }).click({ timeout: 5_000 });
      await choisir(b, /^1, 2, 3/).catch(() => undefined); // les cinq secondes peuvent être passées sur une machine lente
    }
    await tele.waitForFunction(() => window.__plateauTele.etat.etape !== "choix", undefined, { timeout: 15_000, polling: 50 });
    const depart = Date.now();
    const lireResultat = async (t) => {
      const titre = t.page.getByRole("heading", { name: /^(Bien vu|Raté)/ });
      await titre.waitFor({ timeout: 15_000 });
      return { apres: Date.now() - depart, texte: (await t.page.locator(".attente").innerText()).replace(/\s+/g, " ") };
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
    const gagne = vu.texte.startsWith("Bien vu");
    const fin = await bourse(a.pseudo);
    // Le premier parieur mise 5 (son réglage de départ), ou tout ce qu’il a s’il a moins ; à zéro pièce, une mise de 1 offerte.
    const mise = Math.min(5, avant[a.pseudo]);
    const attendu = avant[a.pseudo] === 0 ? [gagne ? 1 : 0] : [gagne ? avant[a.pseudo] + mise : avant[a.pseudo] - mise];
    if (gagne) attendu.push(attendu[0] + 3); // la série a pu payer
    verifier(attendu.includes(fin), `${a.pseudo} avait ${avant[a.pseudo]}, a ${gagne ? "gagné" : "perdu"} et se retrouve avec ${fin} (attendu : ${attendu.join(" ou ")}).`);
    // L’écran d’attente revient tout seul.
    await a.page.getByRole("heading", { name: /^(Bien vu|Raté)/ }).waitFor({ state: "detached", timeout: 8_000 });
    bilan.push(`${gagne ? "+" : "−"} à ${(vu.apres / 1000).toFixed(1)} s`);
  }
  return `${DES} dés pariés (${bilan.join(", ")}), aucun résultat au téléphone avant la télé`;
}
