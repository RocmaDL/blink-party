// Table de rythme du tour par tour, en secondes (spec de la refonte Godot, section 7).
// Source unique : rythme.json, lu aussi par le plateau Godot (copié par apps/plateau-godot/outils/exporter.sh).
import valeurs from "./rythme.json" with { type: "json" };

export type CleRythme = keyof typeof valeurs;
export const RYTHME: Readonly<Record<CleRythme, number>> = valeurs;

/** Durée en millisecondes d’une entrée de la table. */
export function dureeMs(cle: CleRythme): number {
  return Math.round(RYTHME[cle] * 1000);
}
