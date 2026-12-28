// Accès au port de secours : un jeton tiré à chaque démarrage, écrit dans un fichier que seul l’utilisateur peut lire.
// Le serveur MCP (outils/secours) le lit sur le même PC. Il n’apparaît dans aucun journal ni aucune réponse.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const NOM_FICHIER_JETON = "jeton";

/** Tire un jeton et l’écrit (0600, remplacé d’un coup). Lève si le dossier n’est pas accessible en écriture. */
export function creerJeton(dossier: string): string {
  mkdirSync(dossier, { recursive: true, mode: 0o700 });
  const jeton = randomBytes(32).toString("base64url");
  const provisoire = join(dossier, `.${NOM_FICHIER_JETON}-${process.pid}-${randomBytes(4).toString("hex")}`);
  try {
    writeFileSync(provisoire, `${jeton}\n`, { mode: 0o600, flag: "wx" });
    chmodSync(provisoire, 0o600); // le masque du processus ne doit rien ouvrir de plus, ni rien fermer à l’utilisateur
    renameSync(provisoire, join(dossier, NOM_FICHIER_JETON));
  } catch (e) {
    rmSync(provisoire, { force: true });
    throw e;
  }
  return jeton;
}

/** Retire le fichier à l’arrêt, sauf si un autre serveur y a déjà mis le sien. */
export function oublierJeton(dossier: string, jeton: string): void {
  const fichier = join(dossier, NOM_FICHIER_JETON);
  try {
    if (readFileSync(fichier, "utf8").trim() === jeton) rmSync(fichier, { force: true });
  } catch {
    // déjà parti
  }
}

const empreinte = (t: string): Buffer => createHash("sha256").update(t).digest();

/** Comparaison à temps constant, y compris pour deux longueurs différentes. */
export function jetonValide(entete: string | undefined, attendu: string): boolean {
  if (attendu.length === 0) return false;
  const recu = /^Bearer ([\w-]{1,200})$/.exec(entete ?? "")?.[1] ?? "";
  return timingSafeEqual(empreinte(recu), empreinte(attendu));
}
