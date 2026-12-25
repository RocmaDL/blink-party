import { chromium, verifierPile } from "./outils.mjs";
import { demarrerServeurPrive } from "./serveur-prive.mjs";

const noms = [
  "partie-complete",
  "attractions",
  "paris",
  "introduction",
  "bots",
  "reconnexion-telephone",
  "rechargement-tele",
  "retirer-joueur",
  "capitaine-part",
  "capitaine-pause-et-rang",
  "arrivee-en-retard",
  "quitter-et-embarquer",
];
const demandes = process.argv.slice(2);
const inconnus = demandes.filter((nom) => !noms.includes(nom));
const problemesPile = inconnus.length ? [] : await verifierPile({ serveurPrive: Boolean(process.env.E2E_SERVEUR_PRIVE) });
if (inconnus.length) {
  console.error(`Scénario(s) inconnu(s) : ${inconnus.join(", ")}\nChoix : ${noms.join(", ")}`);
  process.exitCode = 2;
} else if (problemesPile.length) {
  console.error(`Pile injoignable, aucun scénario lancé :\n- ${problemesPile.join("\n- ")}`);
  process.exitCode = 1;
} else {
  const selection = demandes.length ? demandes : noms;
  let browser;
  let serveur;
  const resultats = [];
  try {
    // E2E_SERVEUR_PRIVE=3 : parties de trois tours sur un serveur à part, sans toucher à celui de développement.
    if (process.env.E2E_SERVEUR_PRIVE) {
      serveur = await demarrerServeurPrive({ toursMax: Number(process.env.E2E_SERVEUR_PRIVE) });
      process.env.E2E_PORT_SERVEUR = String(serveur.port);
    }
    browser = await chromium.launch({
      // E2E_ANGLE=gl-egl : rendu GPU (bien plus rapide que SwiftShader, surtout pour les captures avec Godot).
      args: process.env.E2E_ANGLE
        ? ["--mute-audio", `--use-angle=${process.env.E2E_ANGLE}`, "--ignore-gpu-blocklist"]
        : ["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    });
    for (const nom of selection) {
      const module = await import(new URL(`./scenarios/${nom}.mjs`, import.meta.url));
      try {
        await module.executer(browser, serveur);
        resultats.push({ nom, ok: true, detail: "réussi" });
      } catch (e) {
        resultats.push({ nom, ok: false, detail: e instanceof Error ? e.message : String(e) });
        console.error(`  ${nom} : ÉCHEC — ${resultats.at(-1).detail}`);
      }
    }
  } catch (e) {
    console.error(`Démarrage impossible : ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    await serveur?.arreter();
  }
  if (resultats.length) {
    console.log("\nRésultats E2E");
    console.log("Scénario                 Résultat");
    console.log("-----------------------  --------");
    for (const r of resultats) console.log(`${r.nom.padEnd(23)}  ${r.ok ? "RÉUSSI" : "ÉCHOUÉ"}`);
    const echoues = resultats.filter((r) => !r.ok).length;
    console.log(`\n${resultats.length - echoues} réussi(s), ${echoues} échoué(s)`);
    if (echoues) process.exitCode = 1;
  }
}
