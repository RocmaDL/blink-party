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
   * Famille de l’objet : 1 protections, 2 objets qui ciblent un joueur, 3 objets qui modifient son propre
   * déplacement. En tour par tour, l’effet est appliqué à l’utilisation (plus de résolution en couches).
   */
  couche: 1 | 2 | 3;
  cible: "aucune" | "joueur";
  /** Le Bouclier annule-t-il cet objet quand il vise son porteur ? (vrai par défaut pour les objets ciblés) */
  bloqueParBouclier?: boolean;
  /** Contrôles propres à l’objet, à l’utilisation. Renvoie un message d’erreur ou null. */
  valider?(ctx: ContexteObjet): string | null;
  /** Applique l’effet, tout de suite (objet utilisé pendant l’étape « choix » du tour du joueur). */
  appliquer(ctx: ContexteObjet): void;
  /** Phrase affichée sur la télé quand l’objet est utilisé. */
  effet(ctx: ContexteObjet): string;
}
