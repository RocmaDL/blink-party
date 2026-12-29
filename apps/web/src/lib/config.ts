export interface ConfigPublique {
  urlPublique: string;
  portServeur: number;
}

let cache: Promise<ConfigPublique> | null = null;

/** Lit /api/config une fois ; repli sur l’hôte de la page si la requête échoue. */
export function chargerConfig(): Promise<ConfigPublique> {
  if (!cache) {
    cache = fetch("/api/config", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("config");
        return r.json() as Promise<ConfigPublique>;
      })
      .catch(() => ({ urlPublique: window.location.origin, portServeur: 2567 }));
  }
  return cache;
}

/** Adresse du serveur de jeu : toujours l’hôte de la page, pour que localhost et l’IP locale marchent. */
export function urlServeur(port: number): string {
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${window.location.hostname}:${port}`;
}

/** La même machine en HTTP : les routes simples du serveur de jeu (`/souvenirs/<jeton>`). */
export function urlServeurHttp(port: number): string {
  return `${window.location.protocol}//${window.location.hostname}:${port}`;
}
