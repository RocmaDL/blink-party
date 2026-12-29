// Aucun mini-jeu muet. Une partie par mini-jeu, jouée par des bots ; on mesure dix fois par seconde tout ce que la télé fait
// sortir (page, plateau 3D, extraits), et on cherche les silences. Rien ne passe par les haut-parleurs.
// E2E_JEUX=ca-va-sauter,blind-test : seulement ceux-là. Le détail va dans SORTIE/sons-<jeu>.json.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { jouerAction, jouerAvecSession, ouvrirTele, ouvrirTelephone, passerIntroduction, SORTIE, voterPasser } from "../outils.mjs";
import { demarrerServeurPrive } from "../serveur-prive.mjs";

const FILMS = JSON.parse(await readFile(new URL("../../../packages/shared/src/presentations.json", import.meta.url), "utf8"));
const JEUX = Object.keys(FILMS).filter((id) => id !== "intro" && id !== "objets");
/** Sous ce niveau (dB, pleine échelle), une télé dans un salon ne fait plus rien entendre. */
const SEUIL_DB = -50;
/** Le plus long silence permis pendant le jeu. */
const SILENCE_MAX_S = Number(process.env.E2E_SILENCE_MAX_S ?? 4);
const DUREE_MAX_MS = 8 * 60_000;
const entendue = (m) => m.db > SEUIL_DB || m.lecteurs > 0;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Une oreille par contexte audio, dans chaque cadre de la page, et la liste des lecteurs qui jouent. */
function poserOreilles() {
  const oreilles = new Map();
  const brancher = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (vers, ...reste) {
    const sortie = brancher.call(this, vers, ...reste);
    if (vers instanceof AudioDestinationNode && this.context instanceof AudioContext) {
      let o = oreilles.get(this.context);
      if (!o) {
        o = this.context.createAnalyser();
        o.fftSize = 4096;
        oreilles.set(this.context, o);
      }
      brancher.call(this, o);
    }
    return sortie;
  };
  const lecteurs = new Set();
  const jouer = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    lecteurs.add(this);
    return jouer.call(this);
  };
  window.__ecouter = () => {
    let puissance = 0;
    for (const o of oreilles.values()) {
      const x = new Float32Array(o.fftSize);
      o.getFloatTimeDomainData(x);
      puissance += x.reduce((s, v) => s + v * v, 0) / x.length;
    }
    return { puissance, lecteurs: [...lecteurs].filter((l) => !l.paused && !l.ended && !l.muted && l.volume > 0 && l.readyState > 2).length };
  };
}

export async function executer(browser) {
  const demandes = process.env.E2E_JEUX?.split(",").map((j) => j.trim()).filter(Boolean) ?? JEUX;
  const inconnus = demandes.filter((id) => !JEUX.includes(id));
  if (inconnus.length) throw new Error(`Mini-jeu(x) inconnu(s) : ${inconnus.join(", ")}. Choix : ${JEUX.join(", ")}`);
  const echecs = [];
  for (const id of demandes) {
    const serveur = await demarrerServeurPrive({ toursMax: 1, miniJeu: id });
    try {
      await jouerAvecSession(`sons-${id}`, browser, (s) => ecouter(s, serveur, id));
    } catch (e) {
      echecs.push(`${id} : ${e instanceof Error ? e.message : String(e)}`);
      console.error(`  sons-${id} : ÉCHEC — ${echecs.at(-1)}`);
    } finally {
      await serveur.arreter();
    }
  }
  if (echecs.length) throw new Error(`${echecs.length} mini-jeu(x) sur ${demandes.length} en défaut :\n${echecs.join("\n")}`);
}

async function ecouter(s, { port, secours }, id) {
  s.portServeur = port;
  const contexte = s.contexte;
  s.contexte = async (options) => {
    const ctx = await contexte(options);
    await ctx.addInitScript(poserOreilles);
    return ctx;
  };
  const { page: tele, code } = await ouvrirTele(s);
  const capitaine = await ouvrirTelephone(s, code, "Capitaine");
  for (let i = 0; i < 3; i++) await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
  await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.filter((j) => j.estBot).length === 3, undefined, { timeout: 30_000 });
  await tele.waitForFunction(() => window.__plateauTele?.pret, undefined, { timeout: 60_000 });
  // Un vrai clic : sans lui, le navigateur garde le son éteint.
  await tele.mouse.click(960, 1060);
  await capitaine.page.getByRole("button", { name: "Lancer la partie" }).click();
  await passerIntroduction([capitaine]);

  const lire = () => tele.evaluate(() => {
    const etat = window.__plateauTele?.etat;
    return { phase: etat?.phase, sousPhase: etat?.miniJeu?.sousPhase ?? null, film: etat?.presentation?.id ?? null };
  });
  for (const limite = Date.now() + 120_000; ;) {
    if (Date.now() > limite) throw new Error("Le mini-jeu n’a jamais commencé.");
    const { phase, sousPhase, film } = await lire();
    if (phase === "mini_jeu" && sousPhase === "jeu" && !film) break;
    if (["annonce_tour", "tour_joueur"].includes(phase)) await secours("passer", { partie: code, facon: "sauter" }).catch(() => undefined);
    else if (phase === "ordre_passage") await jouerAction(capitaine.page).catch(() => false);
    else await voterPasser(capitaine.page);
    await pause(120);
  }
  await secours("confier", { partie: code, joueur: "Capitaine" });

  const mesures = [];
  const debut = Date.now();
  let [photos, photoA] = [0, -99];
  while (Date.now() - debut < DUREE_MAX_MS) {
    const { phase, sousPhase } = await lire();
    if (phase !== "mini_jeu") break;
    let [puissance, lecteurs] = [0, 0];
    for (const cadre of tele.frames()) {
      const m = await cadre.evaluate(() => window.__ecouter?.()).catch(() => null);
      puissance += m?.puissance ?? 0;
      lecteurs += m?.lecteurs ?? 0;
    }
    const ecran = await tele.evaluate(() => (document.querySelector(".hote-jeu h1, .hote-jeu h2, .hote-jeu .bp-bandeau, .hote-jeu, .tele-ecran")?.textContent ?? "").replace(/\s+/g, " ").slice(0, 90));
    const db = Math.round(10 * Math.log10(puissance + 1e-12) * 10) / 10;
    mesures.push({ t: (Date.now() - debut) / 1000, db, lecteurs, sousPhase, ecran });
    // Une image de chaque silence : on voit à quel moment du jeu il tombe.
    const { t } = mesures.at(-1);
    if (t - (mesures.findLast(entendue)?.t ?? 0) > SILENCE_MAX_S && photos < 6 && t - photoA > 15) {
      photoA = t;
      await s.capture(tele, `silence-${++photos}`);
    }
    await pause(60);
  }
  await writeFile(path.join(SORTIE, `sons-${id}.json`), JSON.stringify(mesures));
  return juger(mesures);
}

/** Les silences de plus de `SILENCE_MAX_S`, et la part du temps où l’on entend quelque chose. */
function juger(mesures) {
  const bilan = [];
  const trous = [];
  for (const phase of ["jeu", "resultats"]) {
    const m = mesures.filter((x) => x.sousPhase === phase);
    if (m.length < 2) continue;
    const audible = m.filter(entendue);
    const niveaux = audible.map((x) => x.db).sort((a, b) => a - b);
    bilan.push(`${phase} ${Math.round(m.at(-1).t - m[0].t)} s, audible ${Math.round((100 * audible.length) / m.length)} %, médiane ${niveaux[Math.floor(niveaux.length / 2)] ?? "—"} dB`);
    let depuis = m[0];
    for (const x of [...m, null]) {
      if (x && !entendue(x)) continue;
      const fin = x ?? m.at(-1);
      if (fin.t - depuis.t > SILENCE_MAX_S) trous.push(`${phase} : ${(fin.t - depuis.t).toFixed(1)} s de silence à ${depuis.t.toFixed(0)} s (« ${depuis.ecran.slice(0, 50)} »)`);
      if (x) depuis = x;
    }
  }
  if (trous.length) throw new Error(`${bilan.join(" ; ")}. ${trous.length} trou(s) : ${trous.slice(0, 5).join(" ; ")}`);
  return bilan.join(" ; ");
}
