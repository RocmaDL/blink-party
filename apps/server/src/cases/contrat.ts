// Contrat d’un module de case (game-design/03-cases.md). Un module DÉCRIT ses effets en appelant l’API d’effets ;
// le moteur les applique dans l’ordre de priorité et les journalise.
import type { IdCase, TypeCase } from "@blink/shared";
import type { ApiEffets } from "../moteur/api.js";
import type { JoueurEtat } from "../moteur/types.js";

export interface ContexteCase {
  api: ApiEffets;
  joueur: JoueurEtat;
  caseId: IdCase;
}

export interface ModuleCase {
  /** Type de case du plateau géré par ce module (clé du registre). */
  id: TypeCase;
  nomAffiche: string;
  couleurTravail: string;
  declencheur: "arret" | "passage";
  /** petit = bulle du récap, gros = scène propre. */
  poids: "petit" | "gros";
  dureeSceneSecondes: number;
  texteTele(ctx: ContexteCase): string;
  resoudre(ctx: ContexteCase): void;
}
