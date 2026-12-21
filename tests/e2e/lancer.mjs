import { chromium, verifierPile } from "./outils.mjs";

const noms = [
  "partie-complete",
  "introduction",
  "bots",
  "reconnexion-telephone",
  "rechargement-tele",
  "retirer-joueur",
  "capitaine-part",
  "arrivee-en-retard",
  "quitter-et-embarquer",
];
const demandes = process.argv.slice(2);
const inconnus = demandes.filter((nom) => !noms.includes(nom));
const problemesPile = inconnus.length ? [] : await verifierPile();
if (inconnus.length) {
  console.error(`Scénario(s) inconnu(s) : ${inconnus.join(", ")}\nChoix : ${noms.join(", ")}`);
  process.exitCode = 2;
} else if (problemesPile.length) {
  console.error(`Pile injoignable, aucun scénario lancé :\n- ${problemesPile.join("\n- ")}`);
  process.exitCode = 1;
} else {
  const selection = demandes.length ? demandes : noms;
  let browser;
  const resultats = [];
  try {
    browser = await chromium.launch({
      // E2E_ANGLE=gl-egl : rendu GPU (bien plus rapide que SwiftShader, surtout pour les captures avec Godot).
      args: process.env.E2E_ANGLE
        ? [`--use-angle=${process.env.E2E_ANGLE}`, "--ignore-gpu-blocklist"]
        : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    });
    for (const nom of selection) {
      const module = await import(new URL(`./scenarios/${nom}.mjs`, import.meta.url));
      try {
        await module.executer(browser);
        resultats.push({ nom, ok: true, detail: "réussi" });
      } catch (e) {
        resultats.push({ nom, ok: false, detail: e instanceof Error ? e.message : String(e) });
        console.error(`  ${nom} : ÉCHEC — ${resultats.at(-1).detail}`);
      }
    }
  } catch (e) {
    console.error(`Impossible de démarrer Chromium : ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  } finally {
    await browser?.close();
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
