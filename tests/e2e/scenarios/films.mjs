// Chaque film de présentation se lance-t-il ? Une partie par film : le but du jeu, la boutique, et la règle de chaque mini-jeu,
// déclenchés par le jeu lui-même, puis regardés jusqu’au bout sans voter « Passer ». La télé doit montrer l’image du film, pas la
// carte de repli, avec sa voix, et laisser ensuite la place à la suite.
// E2E_FILMS=intro,objets,blind-test : seulement ceux-là.
import { readFile } from "node:fs/promises";
import { jouerAction, jouerAvecSession, ouvrirTele, ouvrirTelephone, passerIntroduction } from "../outils.mjs";
import { demarrerServeurPrive } from "../serveur-prive.mjs";

const FILMS = JSON.parse(await readFile(new URL("../../../packages/shared/src/presentations.json", import.meta.url), "utf8"));
/** Ces deux-là ne présentent pas un mini-jeu. À trois tours, la boutique ouvre au deuxième. */
const HORS_MINI_JEU = { intro: 1, objets: 3 };
/** La boutique n’ouvre qu’après un tour entier et l’annonce des nouveautés. */
const ATTENTE_MS = 180_000;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function executer(browser) {
  const demandes = process.env.E2E_FILMS?.split(",").map((f) => f.trim()).filter(Boolean) ?? Object.keys(FILMS);
  const inconnus = demandes.filter((id) => !FILMS[id]);
  if (inconnus.length) throw new Error(`Film(s) inconnu(s) : ${inconnus.join(", ")}. Choix : ${Object.keys(FILMS).join(", ")}`);
  const echecs = [];
  for (const id of demandes) {
    const miniJeu = id in HORS_MINI_JEU ? undefined : id;
    const serveur = await demarrerServeurPrive({ toursMax: HORS_MINI_JEU[id] ?? 1, miniJeu });
    try {
      await jouerAvecSession(`films-${id}`, browser, (s) => regarder(s, serveur, id));
    } catch (e) {
      echecs.push(`${id} : ${e instanceof Error ? e.message : String(e)}`);
      console.error(`  films-${id} : ÉCHEC — ${echecs.at(-1)}`);
    } finally {
      await serveur.arreter();
    }
  }
  if (echecs.length) throw new Error(`${echecs.length} film(s) sur ${demandes.length} en défaut :\n${echecs.join("\n")}`);
}

async function regarder(s, { port, secours }, id) {
  s.portServeur = port;
  const { page: tele, code } = await ouvrirTele(s);
  const capitaine = await ouvrirTelephone(s, code, "Capitaine");
  for (let i = 0; i < 2; i++) await capitaine.page.getByRole("button", { name: "Ajouter un bot" }).click();
  await tele.waitForFunction(() => window.__plateauTele?.etat?.joueurs.filter((j) => j.estBot).length === 2, undefined, { timeout: 30_000 });
  // Comme dans un vrai salon, où l’on attend les joueurs : le plateau 3D a fini de se charger quand la partie part.
  await tele.waitForFunction(() => window.__plateauTele?.pret, undefined, { timeout: 60_000 });
  await capitaine.page.getByRole("button", { name: "Lancer la partie" }).click();
  if (id !== "intro") await passerIntroduction([capitaine]);

  // Jusqu’au film, on saute ce qui le précède : les tours, et l’annonce du tour (en un seul tour, elle dit toutes les nouveautés)
  // ou, pour la boutique, les mini-jeux ; son film à elle se joue pendant l’annonce.
  // Le téléphone ne joue que le dé d’ordre : `jouerAction` vote aussi « Passer », et le film disparaîtrait avant d’être vu.
  const aSauter = { intro: [], objets: ["tour_joueur", "mini_jeu", "recompenses"] }[id] ?? ["annonce_tour", "tour_joueur"];
  const filmEnCours = () => tele.evaluate(() => window.__plateauTele?.etat?.presentation?.id ?? null);
  for (const limite = Date.now() + ATTENTE_MS; await filmEnCours() !== id;) {
    if (Date.now() > limite) throw new Error(`Le jeu n’a jamais lancé ce film en ${ATTENTE_MS / 1000} s.`);
    const phase = await tele.evaluate(() => window.__plateauTele?.etat?.phase);
    if (aSauter.includes(phase)) await secours("passer", { partie: code, facon: "sauter" }).catch(() => undefined);
    else if (phase === "ordre_passage") await jouerAction(capitaine.page).catch(() => false);
    await pause(150);
  }

  const debut = Date.now();
  const vu = { departMs: null, position: 0, images: 0, perdues: 0, son: 0, largeur: 0, muet: false, erreur: null, carteApresDepart: false };
  let duree = FILMS[id].dureeMs / 1000;
  let photo = false;
  for (;;) {
    const m = await tele.evaluate(() => {
      const v = document.querySelector(".presentation video");
      const q = v?.getVideoPlaybackQuality();
      return {
        id: window.__plateauTele?.etat?.presentation?.id ?? null,
        carte: Boolean(document.querySelector(".presentation .clin")),
        video: v && { t: v.currentTime, duree: v.duration, largeur: v.videoWidth, visible: v.classList.contains("presentation__film--visible"), images: q.totalVideoFrames, perdues: q.droppedVideoFrames, son: v.webkitAudioDecodedByteCount, muet: v.muted, erreur: v.error?.message ?? null },
      };
    });
    if (m.id !== id) break;
    if (Date.now() - debut > FILMS[id].dureeMs + 20_000) throw new Error("Le film ne laisse jamais la place à la suite.");
    if (m.video) {
      const v = m.video;
      if (Number.isFinite(v.duree)) duree = v.duree;
      if (v.visible && v.t > 0) vu.departMs ??= Date.now() - debut;
      if (vu.departMs !== null) {
        vu.carteApresDepart ||= m.carte;
        vu.muet ||= v.muet;
      }
      vu.erreur ??= v.erreur;
      for (const [cle, valeur] of [["position", v.t], ["images", v.images], ["perdues", v.perdues], ["son", v.son], ["largeur", v.largeur]]) vu[cle] = Math.max(vu[cle], valeur);
      if (!photo && v.t > duree / 2) {
        photo = true;
        await Promise.all([s.capture(tele, "film-tele"), s.capture(capitaine.page, "film-telephone")]);
      }
    }
    await pause(150);
  }
  await pause(1_500);
  await s.capture(tele, "suite-tele");

  const defauts = [];
  if (vu.departMs === null) defauts.push("le film n’est jamais apparu à la télé");
  if (vu.erreur) defauts.push(`erreur du lecteur : ${vu.erreur}`);
  if (vu.position < duree - 1.5) defauts.push(`arrêté à ${vu.position.toFixed(1)} s sur ${duree.toFixed(1)} s`);
  if (!vu.largeur || vu.images < duree * 10) defauts.push(`${vu.images} image(s) seulement`);
  if (!vu.son || vu.muet) defauts.push("joué sans sa voix");
  if (vu.carteApresDepart) defauts.push("la carte de repli recouvre le film");
  if (defauts.length) throw new Error(defauts.join(" ; "));
  return `parti en ${(vu.departMs / 1000).toFixed(1)} s, lu ${vu.position.toFixed(1)} s sur ${duree.toFixed(1)} s, ${vu.images} images (${vu.perdues} perdues), avec sa voix`;
}
