// Un serveur de jeu pour un seul scénario : base en mémoire, ports libres, et l’outil de secours (outils/secours) pour poser
// un pion ou donner des pièces. Il ne touche ni au serveur de développement ni à une partie en cours.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL("../../", import.meta.url));

/** Un port libre à l’instant. */
function portLibre() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

/** Démarre le serveur. `toursMax` : longueur de la partie. `miniJeu` : id du seul mini-jeu à tirer. Rend le port, `secours(commande, données)` et `arreter()`. */
export async function demarrerServeurPrive({ toursMax, miniJeu }) {
  const dossier = await mkdtemp(path.join(tmpdir(), "blink-e2e-"));
  const port = await portLibre();
  const portSecours = await portLibre();
  // Colyseus charge le `.env` du dossier courant et des dossiers au-dessus : lancé à la racine du dépôt, ce serveur reprendrait
  // les parties de la vraie base. D’où deux barrières : une adresse vide, qu’un `.env` ne remplace pas, et un dossier sans `.env`.
  const env = { ...process.env, NODE_ENV: "development", PORT: String(port), DATABASE_URL: "", BLINK_TOURS_MAX: String(toursMax), SECOURS_PORT: String(portSecours), SECOURS_DOSSIER: dossier };
  if (miniJeu) env.BLINK_MINI_JEU = miniJeu;
  delete env.SECOURS_HOTE;
  const processus = spawn(process.execPath, ["--import", import.meta.resolve("tsx"), path.join(RACINE, "apps/server/src/index.ts")], { cwd: dossier, env, stdio: ["ignore", "pipe", "pipe"] });
  let journal = "";
  const noter = (morceau) => { journal = (journal + morceau).slice(-20_000); };
  processus.stdout.on("data", noter);
  processus.stderr.on("data", noter);
  const termine = new Promise((resolve) => processus.once("exit", resolve));

  async function arreter() {
    processus.kill("SIGTERM");
    const force = setTimeout(() => processus.kill("SIGKILL"), 10_000);
    await termine;
    clearTimeout(force);
    await rm(dossier, { recursive: true, force: true });
  }

  const limite = Date.now() + 60_000;
  while (!journal.includes("Outil de secours prêt")) {
    if (processus.exitCode !== null || Date.now() > limite) {
      await arreter();
      throw new Error(`Le serveur du scénario n’a pas démarré :\n${journal}`);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!/Base : mémoire .*parties reprises : 0/.test(journal)) {
    await arreter();
    throw new Error(`Le serveur du scénario doit démarrer en mémoire et sans aucune partie :\n${journal}`);
  }
  const jeton = (await readFile(path.join(dossier, "jeton"), "utf8")).trim();

  /** Une commande de l’outil de secours ; lève avec la phrase du serveur en cas de refus. */
  async function secours(commande, donnees = {}) {
    const reponse = await fetch(`http://127.0.0.1:${portSecours}/secours`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ commande, ...donnees }),
    });
    const corps = await reponse.json();
    if (!reponse.ok) throw new Error(`Secours « ${commande} » : ${corps.erreur}`);
    return corps.resultat;
  }

  return { port, secours, arreter, journal: () => journal };
}
