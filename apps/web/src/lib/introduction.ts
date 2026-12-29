// Règle d’affichage du dé d’ordre : fonction pure (testée avec `node --test`).
import type { EtatPublic } from "@blink/shared";

/**
 * Le calque « Qui commence ? » de la télé est visible pendant l’attente des dés : phase
 * `ordre_passage`, ordre pas encore fixé, et au moins un joueur qui n’a pas encore lancé (`aAgi` faux).
 * Dès que tous ont lancé (`aAgi` partout vrai : le serveur vide `ordreAttendus`), la révélation Godot
 * prend le relais ; à une égalité, seuls les ex æquo repassent à `aAgi` faux et le calque revient.
 */
export function calqueOrdreVisible(etat: EtatPublic): boolean {
  if (etat.phase !== "ordre_passage" || etat.ordre.length > 0) return false;
  return etat.joueurs.some((j) => !j.aAgi);
}
