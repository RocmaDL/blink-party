// Lecture défensive de la vue d’un mini-jeu. Le serveur l’envoie en forme libre : on ne fait pas confiance au type.

/** La vue si son `etape` est connue de l’écran, sinon `null` (l’écran montre alors son introduction). */
export function lireVue<V extends { etape: string }>(vue: unknown, etapes: readonly V["etape"][]): V | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const { etape } = vue as { etape: unknown };
  return typeof etape === "string" && (etapes as readonly string[]).includes(etape) ? (vue as V) : null;
}
