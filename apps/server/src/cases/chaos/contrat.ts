// Contrat d’un événement Chaos (docs/superpowers/specs/2026-12-28-retours-soiree.md, §6) : 11 mauvais, 7 bons, un fichier chacun.
import type { ApiEffets } from "../../moteur/api.js";
import type { ReglagesChaos } from "../../moteur/reglages.js";
import type { JoueurEtat } from "../../moteur/types.js";

export interface ContexteChaos {
  api: ApiEffets;
  joueur: JoueurEtat;
  /** Paramètres de l’événement dans reglages.json (poids, montants…). */
  params: ReglagesChaos;
}

/** Ce qui va se passer : la phrase part à la télé d’abord, l’effet s’applique ensuite (la cause se voit avant l’effet). */
export interface SortChaos {
  /** 14 mots au plus : le nom du joueur et le montant réel. */
  description: string;
  appliquer(): void;
}

export interface ModuleChaos {
  /** Identifiant, identique à celui de reglages.json et de la voix (`chaos.<id>`). */
  id: string;
  nom: string;
  /** Favorable ou défavorable : décide du tirage, du rattrapage et de la couleur à la télé. */
  bon: boolean;
  /** Faux : l’événement ne ferait rien ici et maintenant, il n’est pas tiré. Absent : toujours possible. */
  possible?(ctx: ContexteChaos): boolean;
  /** Décide de tout (cible, montants) sans rien changer à la partie. */
  preparer(ctx: ContexteChaos): SortChaos;
}

export function nombre(params: ReglagesChaos, cle: string): number {
  const v = params[cle];
  if (typeof v !== "number") throw new Error(`Réglage Chaos manquant : ${params.id}.${cle}`);
  return v;
}

/** Part d’une bourse, arrondie au supérieur : une seule pièce compte aussi. */
export function partDe(pieces: number, part: number): number {
  return Math.min(pieces, Math.ceil(pieces * part));
}

/** Un Bouclier, ou une longue absence, met à l’abri de ce qui vise ce joueur-là (comme avec la Pie), pas de ce qui touche une zone ou toute la table. */
export function aLAbri(api: ApiEffets, cible: JoueurEtat): boolean {
  return cible.tour.modif.bouclier || api.estVeille(cible.id);
}
