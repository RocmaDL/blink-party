// Une page restée ouverte pendant une mise à jour du site garde l’ancien code, et les morceaux qu’elle n’a pas encore
// chargés n’existent plus. À la reconnexion, elle compare sa version à celle du site et se recharge si elle a changé :
// la télé garde son jeton (sessionStorage) et le téléphone sa place, la partie continue.
// La partie pure n’importe rien : elle tourne sous `node --test`.

/** Posée à la compilation par next.config.ts. Vide en développement : le rechargement à chaud s’en occupe. */
export const VERSION_SITE: string = process.env.NEXT_PUBLIC_VERSION_SITE ?? "";

/** Le site peut revenir après le serveur de jeu : la version est redemandée à ces moments, en ms après la reconnexion. */
export const VERIFICATIONS_VERSION_MS = [0, 5_000, 15_000, 40_000] as const;

const CLE_ESSAI = "blink:version-rechargee";

/**
 * Faut-il recharger la page ? Jamais deux fois pour la même version : si le navigateur ressert l’ancienne page malgré
 * le rechargement, elle ne tourne pas en boucle.
 */
export function doitRecharger(ici: string, servie: unknown, dejaRechargeePour: string | null): boolean {
  return ici !== "" && typeof servie === "string" && servie !== "" && servie !== ici && servie !== dejaRechargeePour;
}

/** À appeler après une reconnexion. Rend de quoi abandonner les vérifications en attente. */
export function surveillerVersion(): () => void {
  if (VERSION_SITE === "") return () => {};
  const minuteurs = VERIFICATIONS_VERSION_MS.map((ms) => setTimeout(() => void verifier(), ms));
  const arreter = () => minuteurs.forEach(clearTimeout);
  const verifier = async () => {
    try {
      const reponse = await fetch("/api/config", { cache: "no-store" });
      const { version } = (await reponse.json()) as { version?: unknown };
      if (!doitRecharger(VERSION_SITE, version, sessionStorage.getItem(CLE_ESSAI))) return;
      // Sans stockage, pas de garde contre la boucle : l’écriture échoue alors avant le rechargement.
      sessionStorage.setItem(CLE_ESSAI, version as string);
      arreter();
      window.location.reload();
    } catch {
      /* site pas encore revenu, ou stockage indisponible : la page garde son code */
    }
  };
  return arreter;
}
