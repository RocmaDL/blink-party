// L’achat du Blink, chaque attraction du plateau, le Tournesol, la Citerne, une Pousse, le duel, le Crépuscule et la boutique,
// joués sur de vrais téléphones, avec le téléphone du joueur montré dans le coin de la télé. Le plateau évolue : chaque lieu est
// vu au tour où il est ouvert (`tourNouveaute`, packages/shared/src/evolution.ts), et jamais avant.
// Il se joue sur Grand Saturne, seul plateau qui réunit tous ces lieux : les cases ci-dessous sont les siennes.
// Le scénario a son propre serveur (serveur-prive.mjs) : avant chaque lancer, l’outil de secours pose le pion à la porte du
// lieu à voir et donne un « Dé choisi » ; tout le reste passe par les écrans.
import { captureEtapes, choisirPlateau, jouerAction, jouerAvecSession, ouvrirTele, ouvrirTelephone, passerIntroduction } from "../outils.mjs";
import { demarrerServeurPrive } from "../serveur-prive.mjs";

/** À quatre tours : la boutique s’ouvre au deuxième, les attractions et les duels au troisième, le Crépuscule tombe au dernier. */
const TOURS = 4;
const ATTENTE = 90_000;
/** Le site de développement recharge toutes les pages quand on y modifie un écran : une fiche ouverte se referme alors, un
 * choix à moitié fait se perd. Un échec survenu après un tel rechargement fait repartir l’essai de zéro ; tout autre échec compte. */
const ESSAIS = 3;
/** Loin de tous les trajets du scénario, et sur des cases différentes : personne ne se croise par hasard. */
const A_L_ECART = ["P05", "P30", "P34", "P14"];
/** Là où le Blink ne gêne aucun trajet : sur une route, il poserait sa question avant celle du lieu à voir. */
const BLINK_A_L_ECART = "P37";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function executer(browser) {
  for (let essai = 1; ; essai++) {
    const serveur = await demarrerServeurPrive({ toursMax: TOURS });
    let rechargements = 0;
    try {
      return await jouerAvecSession("attractions", browser, (s) => jouer(s, serveur, () => rechargements++));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (rechargements === 0 || essai === ESSAIS) throw new Error(`${message}\nPages rechargées en cours de partie : ${rechargements}\nJournal du serveur :\n${serveur.journal().slice(-1500)}`);
      console.log(`    essai ${essai} abandonné : le site a rechargé ${rechargements} page(s) en cours de partie (${message.split("\n")[0]})`);
    } finally {
      await serveur.arreter();
    }
  }
}

async function jouer(s, { port, secours }, surRechargement) {
  s.portServeur = port;
  const { page: tele, code } = await ouvrirTele(s, { telephone: true });
  const telephones = [];
  for (const nom of ["Alba", "Basile", "Chloé", "Dario"]) telephones.push(await ouvrirTelephone(s, code, nom));
  await choisirPlateau(telephones[0].page, "Grand Saturne");
  await telephones[0].page.getByRole("button", { name: "Lancer la partie" }).click();
  await passerIntroduction(telephones);
  for (const page of [tele, ...telephones.map((t) => t.page)]) page.on("load", surRechargement);

  const voir = () => secours("voir");
  const fiche = async (pseudo) => (await voir()).joueurs.find((j) => j.pseudo === pseudo);
  const bouton = (qui, nom) => qui.page.getByRole("button", { name: nom }).first();
  const titre = (qui, nom) => qui.page.getByRole("heading", { name: nom, exact: true }).first().waitFor({ timeout: ATTENTE });
  const texte = (qui, motif) => qui.page.getByText(motif).first().waitFor({ timeout: ATTENTE });
  const verifier = (vrai, phrase) => { if (!vrai) throw new Error(phrase); };

  /** Attend qu’un téléphone ait la main, en répondant à tout le reste sauf au dé, qui attend sa préparation ; les mini-jeux sont passés, ils ont leurs scénarios. */
  async function aQui(dernier) {
    const limite = Date.now() + 4 * ATTENTE;
    while (Date.now() < limite) {
      const etat = await voir();
      const actif = etat.joueurs.find((j) => j.aLaMain);
      const cle = `${etat.moment}`;
      if (actif && cle !== dernier) {
        const qui = telephones.find((t) => t.pseudo === actif.pseudo);
        if (await bouton(qui, /^Lancer le dé$/).isVisible()) return { qui, cle, autres: telephones.filter((t) => t !== qui) };
      } else {
        if (etat.miniJeu) await secours("passer", { facon: "sauter" }).catch(() => undefined);
        for (let i = 0; i < telephones.length; i++) await jouerAction(telephones[i].page, i, { sansDe: true }).catch(() => false);
      }
      await pause(300);
    }
    throw new Error("Aucun téléphone n’a la main.");
  }

  /** Pose les pions et le Blink, puis règle la bourse. */
  async function preparer({ qui, autres }, { depart, pieces }) {
    const libres = A_L_ECART.filter((c) => c !== depart);
    for (const [i, autre] of autres.entries()) await poser(autre, libres[i]);
    await poser(qui, depart, pieces);
    // En dernier : le Blink ne se pose jamais sur un pion.
    if ((await voir()).blink !== BLINK_A_L_ECART) await secours("blink", { case: BLINK_A_L_ECART });
  }
  async function poser({ pseudo }, ou, pieces) {
    const f = await fiche(pseudo);
    const ecart = pieces === undefined ? 0 : pieces - f.pieces;
    if (f.case !== ou || ecart !== 0) await secours("corriger", { joueur: pseudo, ...(f.case !== ou ? { case: ou } : {}), ...(ecart !== 0 ? { pieces: ecart } : {}) });
  }
  async function lancer(qui, valeur) {
    const { objets } = await fiche(qui.pseudo);
    if (!objets.includes("Dé choisi")) await secours("corriger", { joueur: qui.pseudo, objetsAjoutes: ["Dé choisi"] });
    await bouton(qui, /^Dé choisi/).click({ timeout: ATTENTE });
    await qui.page.getByRole("radio", { name: String(valeur), exact: true }).or(qui.page.getByRole("button", { name: String(valeur), exact: true })).first().click({ timeout: ATTENTE });
    await bouton(qui, /^Utiliser Dé choisi/).click({ timeout: ATTENTE });
    await bouton(qui, /^Lancer le dé$/).click({ timeout: ATTENTE });
  }

  /** Le lieu demande d’abord si l’on entre. Rien ne presse : la partie attend la réponse. */
  async function devant(qui, lieu, reponse) {
    await texte(qui, new RegExp(`^(Te voilà|Tu passes) devant ${lieu}`));
    await bouton(qui, reponse).click({ timeout: ATTENTE });
  }

  /** Le téléphone et la télé au même moment. */
  const photos = (qui, nom) => Promise.all([s.capture(qui.page, nom), s.capture(tele, `${nom}-tele`)]);

  const vus = [];
  let acheteur = null;
  const LIEUX = {
    Citerne: async (tour) => {
      await preparer(tour, { depart: "CN3", pieces: 10 });
      await secours("plateau", { citerne: 23 });
      await lancer(tour.qui, 1);
      await attendre(async () => (await voir()).plateau.citerne === 5, "la Citerne n’a pas été vidée");
      const { pieces } = await fiche(tour.qui.pseudo);
      verifier(pieces >= 33, `la Citerne devait verser 23 pièces, ${tour.qui.pseudo} en a ${pieces}.`);
    },
    "Blink laissé": async (tour) => {
      await preparer(tour, { depart: "P36", pieces: 25 });
      await lancer(tour.qui, 1);
      await texte(tour.qui, /^Tu veux ce Blink pour 20\spièces/);
      await photos(tour.qui, "blink");
      await bouton(tour.qui, "Laisser").click();
      await attendre(async () => !(await fiche(tour.qui.pseudo)).aLaMain, "le tour ne s’est pas terminé");
      verifier((await fiche(tour.qui.pseudo)).blinks === 0 && (await voir()).blink === BLINK_A_L_ECART, "Un Blink laissé doit rester à sa place.");
    },
    "Blink acheté": async (tour) => {
      await preparer(tour, { depart: "P36", pieces: 25 });
      await lancer(tour.qui, 1);
      await bouton(tour.qui, /^Acheter le Blink, 20\spièces/).click({ timeout: ATTENTE });
      await attendre(async () => (await fiche(tour.qui.pseudo)).blinks === 1, "le Blink payé n’est pas arrivé");
      await s.capture(tele, "blink-tele-achat");
    },
    Serre: async (tour) => {
      await preparer(tour, { depart: "CV2", pieces: 20 });
      await lancer(tour.qui, 1);
      await devant(tour.qui, "la Serre", "Entrer");
      await titre(tour.qui, "La Serre");
      await bouton(tour.qui, "Passer").waitFor();
      await texte(tour.autres[0], "Regarde la télé");
      await photos(tour.qui, "serre");
      await bouton(tour.qui, /^Acheter une Graine/).click();
      await attendre(async () => (await fiche(tour.qui.pseudo)).objets.includes("Graine"), "la Graine n’est pas arrivée dans le sac");
      acheteur = tour.qui;
    },
    Lunette: async (tour) => {
      await preparer(tour, { depart: "EA3", pieces: 20 });
      const avant = (await voir()).blink;
      await lancer(tour.qui, 3);
      await devant(tour.qui, "la Lunette", "Entrer");
      await titre(tour.qui, "La Lunette");
      verifier(!await bouton(tour.qui, /^Envoyer le Blink/).isEnabled(), "Lunette : le bouton doit attendre un quartier.");
      await tour.qui.page.locator(".bp-mini-carte [role=button]").first().click({ timeout: ATTENTE });
      await photos(tour.qui, "lunette");
      await bouton(tour.qui, /^Envoyer le Blink/).click();
      await attendre(async () => (await voir()).blink !== avant, "le Blink n’a pas bougé");
      await s.capture(tele, "lunette-tele-effet");
    },
    Pie: async (tour) => {
      await preparer(tour, { depart: "EB3", pieces: 5 });
      const [victime] = tour.autres;
      await poser(victime, (await fiche(victime.pseudo)).case, 12);
      await lancer(tour.qui, 3);
      await devant(tour.qui, "la Pie", "Entrer");
      await titre(tour.qui, "La Pie");
      verifier(!await bouton(tour.qui, /Un Blink/).isEnabled(), "Pie : le Blink est hors de prix, il doit être grisé.");
      await photos(tour.qui, "pie-quoi");
      await bouton(tour.qui, /Des pièces/).click();
      await s.capture(tour.qui.page, "pie-qui");
      await tour.qui.page.locator("button.cible", { hasText: victime.pseudo }).click({ timeout: ATTENTE });
      await bouton(tour.qui, /^Chiper /).click({ timeout: ATTENTE });
      await attendre(async () => (await fiche(victime.pseudo)).pieces === 7, "la Pie n’a pas pris 5 pièces");
      await s.capture(tele, "pie-tele-effet");
    },
    Cueillette: async (tour) => {
      await preparer(tour, { depart: "EC3", pieces: 5 });
      await lancer(tour.qui, 2);
      await devant(tour.qui, "la Cueillette", "Entrer");
      await titre(tour.qui, "La Cueillette");
      await photos(tour.qui, "cueillette");
      await bouton(tour.qui, "Cueillir").click();
      // Une pomme sur six est véreuse : soit on garde le panier, soit la halte est finie.
      const garder = bouton(tour.qui, "Je garde");
      await attendre(async () => (await garder.isVisible() && await garder.isEnabled()) || !await tour.qui.page.getByRole("heading", { name: "La Cueillette" }).isVisible(), "la Cueillette ne répond pas");
      if (await garder.isVisible()) {
        await garder.click();
        await attendre(async () => (await fiche(tour.qui.pseudo)).pieces >= 8, "le panier n’est pas arrivé");
      } else vus.push("(pomme véreuse)");
    },
    Tournesol: async (tour) => {
      await preparer(tour, { depart: "CN3", pieces: 20 });
      await lancer(tour.qui, 3);
      await texte(tour.qui, /^Quelle route\s\?/);
      const payante = bouton(tour.qui, /Tourner le Tournesol, 5\spièces/);
      await payante.waitFor({ timeout: ATTENTE });
      await s.capture(tour.qui.page, "tournesol");
      await payante.click();
      await attendre(async () => (await fiche(tour.qui.pseudo)).pieces <= 15, "le Tournesol n’a rien coûté");
      await attendre(async () => /^C[EO]/.test((await fiche(tour.qui.pseudo)).case), "le pion n’a pas pris la route payée");
    },
    Duel: async (tour) => {
      await preparer(tour, { depart: "P20", pieces: 20 });
      const [rival] = tour.autres;
      await poser(rival, "P21", 20);
      await lancer(tour.qui, 1);
      for (const [un, autre] of [[tour.qui, rival], [rival, tour.qui]]) {
        await texte(un, new RegExp(`^Duel contre ${autre.pseudo}`));
        await bouton(un, "Lancer le dé du duel").waitFor({ timeout: ATTENTE });
      }
      await captureEtapes(s, tele, telephones, "duel");
      for (const un of [rival, tour.qui]) await bouton(un, "Lancer le dé du duel").click().catch(() => undefined);
    },
    "Crépuscule et Citerne": async (tour) => {
      // Après le rappel d’un événement, la phrase continue : « +8 sur le colis, au Potager, tout compte double. »
      await texte(tour.qui, /tout compte double/i);
      await preparer(tour, { depart: "CN3", pieces: 10 });
      await secours("plateau", { citerne: 23 });
      await lancer(tour.qui, 1);
      await attendre(async () => (await voir()).plateau.citerne === 5, "la Citerne n’a pas été vidée");
      const { pieces } = await fiche(tour.qui.pseudo);
      verifier(pieces >= 33, `la Citerne devait verser 23 pièces, ${tour.qui.pseudo} en a ${pieces}.`);
    },
    Station: async (tour) => {
      await preparer(tour, { depart: "P16", pieces: 40 });
      await lancer(tour.qui, 1);
      await devant(tour.qui, "la boutique", "Entrer");
      await titre(tour.qui, "La boutique");
      await tele.evaluate(guetterLeRetourDuTelephone);
      const avant = (await fiche(tour.qui.pseudo)).objets;
      const etal = await tele.evaluate(() => JSON.stringify(window.__plateauTele.etat.station));
      const voixAvant = new Set(s.sonores);
      await tour.qui.page.getByRole("group", { name: "Les objets de la boutique" }).locator(".objet:not(.objet--refuse) .objet__tete").first().click({ timeout: ATTENTE });
      await bouton(tour.qui, /^Acheter ./).click();
      await photos(tour.qui, "station");
      await bouton(tour.qui, /^J’ai fini$/).click({ timeout: ATTENTE });
      await attendre(async () => (await fiche(tour.qui.pseudo)).pieces < 40, "l’achat n’a pas été payé");
      await s.capture(tele, "station-tele-achat");
      // L’achat est secret : l’étal de la télé ne change pas, aucun écran à part celui de l’acheteur ne nomme l’objet, aucune voix non plus.
      const [achete] = (await fiche(tour.qui.pseudo)).objets.filter((o) => !avant.includes(o));
      verifier(achete, "l’objet acheté n’est pas dans le sac");
      const etalApres = await tele.evaluate(() => JSON.stringify(window.__plateauTele.etat.station ?? null));
      verifier(etalApres === "null" || etalApres === etal, `L’étal de la télé a changé après l’achat :\n${etal}\n${etalApres}`);
      for (const { page, pseudo } of tour.autres) verifier(!(await page.locator("main").innerText()).includes(achete), `Le téléphone de ${pseudo} nomme l’objet acheté (${achete}).`);
      const annonce = await tele.evaluate(() => document.body.innerText);
      verifier(!annonce.includes(achete), `La télé nomme l’objet acheté (${achete}).`);
      const voix = [...s.sonores].filter((v) => !voixAvant.has(v) && v.includes("/objet."));
      verifier(voix.length === 0, `La télé charge une voix d’objet après l’achat : ${voix.join(", ")}.`);
      console.log(`    achat secret (${achete}) : ni la télé, ni les voix, ni les autres téléphones ne le disent`);
      await attendre(() => tele.evaluate(() => window.__etal.retourA !== null), "le téléphone n’est pas revenu dans le coin de la télé");
      const { nonJoues, retourA, joueA } = await tele.evaluate(() => window.__etal);
      await s.capture(tele, "station-tele-retour");
      verifier(nonJoues === 0, `Le téléphone est revenu avec ${nonJoues} événement(s) de la Station encore à jouer.`);
      verifier(retourA - joueA >= 1000, `Le téléphone est revenu ${Math.round(retourA - joueA)} ms après l’achat : l’étal se referme encore.`);
      console.log(`    téléphone revenu ${Math.round(retourA - joueA)} ms après le dernier événement de la Station`);
    },
    "Station passée": async (tour) => {
      await preparer(tour, { depart: "P16", pieces: 40 });
      await lancer(tour.qui, 2);
      await devant(tour.qui, "la boutique", "Passer");
      await attendre(async () => (await fiche(tour.qui.pseudo)).case === "P18", "le pion n’est pas reparti");
      verifier((await tele.evaluate(() => window.__plateauTele.etat.etape)) !== "station", "La Station s’ouvre à qui a répondu « Passer ».");
    },
  };

  /** Par tour de table, dans l’ordre des joueurs. `null` : un tour ordinaire. Le quatrième tour est aussi celui de la Graine. */
  const etapes = [
    ["Citerne", "Blink laissé", "Blink acheté", null],
    ["Station", "Station passée", null, null],
    ["Serre", "Lunette", "Pie", "Cueillette"],
    ["Tournesol", "Duel", "Crépuscule et Citerne"],
  ].flat();

  let cle = null;
  let plantee = false;
  for (let i = 0; i < TOURS * telephones.length; i++) {
    const tour = await aQui(cle);
    cle = tour.cle;
    const nom = etapes[i];
    if (acheteur === tour.qui && !plantee) {
      await poser(tour.qui, "P11");
      await bouton(tour.qui, /^Graine/).click({ timeout: ATTENTE });
      await s.capture(tour.qui.page, "graine");
      await bouton(tour.qui, "Planter Graine").click({ timeout: ATTENTE });
      await attendre(async () => (await voir()).plateau.pousses.includes(`P11 : ${tour.qui.pseudo}`), "la Pousse n’est pas plantée");
      plantee = true;
      vus.push("Pousse");
    }
    if (nom === undefined) break;
    if (nom === null) {
      await preparer(tour, { depart: "P28", pieces: 10 });
      await bouton(tour.qui, /^Lancer le dé$/).click({ timeout: ATTENTE });
      continue;
    }
    await LIEUX[nom](tour);
    vus.push(nom);
    console.log(`    ${nom} : vu`);
  }
  verifier(plantee, "L’acheteur de la Graine n’a jamais pu la planter.");
  await captureEtapes(s, tele, telephones, "fin");
  return `vus : ${vus.join(", ")}`;
}

/** Dans la page de la télé : note quand Godot a joué le dernier événement de la Station, et quand le téléphone revient. */
function guetterLeRetourDuTelephone() {
  const releve = (window.__etal = { attendus: [], joueA: null, retourA: null, nonJoues: null });
  const minuteur = setInterval(() => {
    const { etat, envoyesA, finis } = window.__plateauTele;
    if (etat.etape === "station") {
      releve.attendus = Object.keys(envoyesA).filter((id) => !finis.includes(id));
      return;
    }
    const nonJoues = releve.attendus.filter((id) => !finis.includes(id)).length;
    if (nonJoues === 0) releve.joueA ??= performance.now();
    if (!document.querySelector(".telephone-tele--visible")) return;
    Object.assign(releve, { retourA: performance.now(), nonJoues });
    clearInterval(minuteur);
  }, 30);
}

/** Attend qu’une condition lue sur le serveur ou à l’écran devienne vraie. */
async function attendre(condition, sinon) {
  const limite = Date.now() + ATTENTE;
  while (Date.now() < limite) {
    if (await condition()) return;
    await pause(300);
  }
  throw new Error(`Attendu en vain : ${sinon}.`);
}
