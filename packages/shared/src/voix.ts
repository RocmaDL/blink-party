// Voix off : texte et durée de chaque réplique (apps/web/public/voix/<id>.ogg). Fabriqué par outils/voix, jamais à la main.
import valeurs from "./voix.json" with { type: "json" };

export const VOIX: Readonly<Record<string, { texte: string; ms: number }>> = valeurs;

/** Durée (ms) d’une réplique, ou null si elle n’existe pas. */
export function dureeVoixMs(id: string): number | null {
  return VOIX[id]?.ms ?? null;
}
