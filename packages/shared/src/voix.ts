// Voix off : texte et durée de chaque réplique (apps/web/public/voix/<id>.ogg). Fabriqué par outils/voix, jamais à la main.
import valeurs from "./voix.json" with { type: "json" };

/** Sans `ms`, aucune voix enregistrée ne dit ce texte : la télé l’affiche, le temps de le lire, et se tait. */
export const VOIX: Readonly<Record<string, { texte: string; ms?: number }>> = valeurs;

/** Durée (ms) de la voix qui dit cette réplique, ou null : réplique inconnue, à enregistrer, ou dont le texte a changé depuis. */
export function dureeVoixMs(id: string): number | null {
  return VOIX[id]?.ms ?? null;
}
