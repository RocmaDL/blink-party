// Contrat d’un module d’objet (game-design/04-objets-et-boutique.md). Le prix et l’activation vivent dans reglages.json.
import type { IdObjet } from "@blink/shared";
import type { ApiObjets } from "../moteur/api.js";
import type { JoueurEtat } from "../moteur/types.js";

export interface ContexteObjet {
  api: ApiObjets;
  utilisateur: JoueurEtat;
  /** Joueur visé, ou null pour un objet sans cible. */
  cible: JoueurEtat | null;
  /** Valeur choisie par le joueur (Dé choisi). */
  valeur: number | null;
}

export interface ModuleObjet {
  id: IdObjet;
  nom: string;
  description: string;
  /**
   * Couche de résolution : 1 protections, 2 objets qui ciblent un joueur, 3 objets qui modifient son propre
   * déplacement. Dans une couche, l’ordre de priorité décide (le dernier du classement d’abord).
   */
  couche: 1 | 2 | 3;
  cible: "aucune" | "joueur";
  /** Le Bouclier annule-t-il cet objet quand il vise son porteur ? (vrai par défaut pour les objets ciblés) */
  bloqueParBouclier?: boolean;
  /** Contrôles propres à l’objet, à l’utilisation. Renvoie un message d’erreur ou null. */
  valider?(ctx: ContexteObjet): string | null;
  /** Résout l’effet (à la révélation, dans l’ordre des couches). */
  appliquer(ctx: ContexteObjet): void;
  /** Phrase affichée à la révélation. */
  effet(ctx: ContexteObjet): string;
}
