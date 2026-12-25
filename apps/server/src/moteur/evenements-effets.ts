// Effets de l’événement du plateau sur les règles du tour, lus par le reste du moteur : navettes, prix du Blink, dé,
// cases, colis. Aucun de ces modificateurs n’est stocké ailleurs que dans `s.evenement` : quand l’événement s’arrête,
// la règle normale revient d’elle-même.
import { quartierDe } from "../evenements/zones.js";
import type { IdCase, IdEvenement } from "@blink/shared";
import type { Partie } from "./partie.js";
import type { EvenementEtat, JoueurEtat } from "./types.js";

/** L’événement demandé, si son effet compte en ce moment. */
export function evenementActif(p: Partie, id: IdEvenement): EvenementEtat | null {
  const e = p.s.evenement;
  return e && e.id === id && e.etape === "actif" && p.s.tour <= e.tourFin ? e : null;
}

/** Remise sur le Blink pendant « Blink en promotion » (0 sinon). */
export function remiseBlink(p: Partie): number {
  return evenementActif(p, "blink_brade")?.valeur ?? 0;
}

/** « Un dé pour tous » : la valeur du dé commun, sinon null. */
export function deCommun(p: Partie): number | null {
  return evenementActif(p, "un_de_pour_tous")?.valeur ?? null;
}

/** « Vent dans le dos » : ce joueur lance un dé de plus. */
export function aUnSecondDe(p: Partie, j: JoueurEtat): boolean {
  return evenementActif(p, "vent_dans_le_dos")?.joueurs?.includes(j.id) ?? false;
}

/** « Jour de trêve » : une case rouge paie comme une bleue. Vrai si l’effet rouge a été remplacé. */
export function caseRougeEnTreve(p: Partie, j: JoueurEtat): boolean {
  if (!evenementActif(p, "jour_bleu")) return false;
  p.api.gagnerPieces(j.id, p.reglages.cases.bleue * p.api.facteurDuSoir, "jour de trêve");
  return true;
}

/** « Floraison » : pièces en plus à qui s’arrête dans le quartier fleuri. */
export function primeFloraison(p: Partie, j: JoueurEtat): void {
  const e = evenementActif(p, "floraison");
  if (e?.quartier && j.position && quartierDe(p.graphe, j.position) === e.quartier) p.api.gagnerPieces(j.id, e.valeur ?? 0, "floraison");
}

/** Durée de la scène du colis ramassé, avant le gain de pièces (ms). */
export const DUREE_COLIS_MS = 2500;

/**
 * « Colis perdu » : le pion passe sur la case du colis, le ramasse et l’événement s’arrête. Renvoie le temps (ms) à
 * laisser à la télé, 0 s’il n’y a rien à ramasser.
 */
export function ramasserColis(p: Partie, j: JoueurEtat, caseId: IdCase): number {
  const e = evenementActif(p, "colis_perdu");
  if (!e || !e.cases?.includes(caseId)) return 0;
  p.s.evenement = null;
  p.evenement({
    type: "scene",
    nom: "evenement",
    dureeMs: DUREE_COLIS_MS,
    donnees: { id: e.id, temps: "effet", nom: e.nom, texte: `${j.pseudo} trouve le colis.`, cases: [caseId], joueurs: [j.id], valeur: e.valeur ?? 0 },
  });
  p.api.gagnerPieces(j.id, e.valeur ?? 0, "colis perdu");
  return DUREE_COLIS_MS;
}
