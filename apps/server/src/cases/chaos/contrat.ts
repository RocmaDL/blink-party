// Contrat d’un événement Chaos (game-design/03-cases.md, 14 événements). Un fichier par événement.
import type { ApiEffets } from "../../moteur/api.js";
import type { ReglagesChaos } from "../../moteur/reglages.js";
import type { JoueurEtat } from "../../moteur/types.js";

export interface ContexteChaos {
  api: ApiEffets;
  joueur: JoueurEtat;
  /** Paramètres de l’événement dans reglages.json (poids, montants…). */
  params: ReglagesChaos;
}

export interface ModuleChaos {
  /** Identifiant, identique à celui de reglages.json. */
  id: string;
  nom: string;
  /** Favorable ou défavorable : sert aux multiplicateurs de rattrapage. */
  bon: boolean;
  /** Gros événement (touche un autre joueur ou le Blink) : scène propre au lieu d’une bulle. */
  gros: boolean;
  dureeSceneSecondes: number;
  /** Applique l’effet et renvoie la phrase affichée à la Télé. */
  resoudre(ctx: ContexteChaos): string;
}

export function nombre(params: ReglagesChaos, cle: string): number {
  const v = params[cle];
  if (typeof v !== "number") throw new Error(`Réglage Chaos manquant : ${params.id}.${cle}`);
  return v;
}
