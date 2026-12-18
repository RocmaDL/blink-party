// Règles d’affichage du téléphone au tour par tour : qui peut agir, quand vibrer, comment lire une route.
// Fonctions pures (testées avec `node --test`), sans React ni navigateur.

import type { ActionAttendue, ActionJoueur, EtatPrive, EtatPublic, IdCase } from "@blink/shared";

/** Actions que seul le joueur actif peut avoir pendant un tour. */
const ACTIONS_DE_TOUR: ReadonlySet<ActionAttendue["type"]> = new Set(["mon_tour", "route", "blink", "station", "cible"]);

/** Vrai quand c’est à ce téléphone de jouer son tour. */
export function estMonTour(etat: EtatPublic, prive: EtatPrive): boolean {
  return etat.phase === "tour_joueur" && etat.joueurActifId !== null && etat.joueurActifId === prive.joueurId;
}

/**
 * Action à afficher. Une action de tour n’est montrée qu’au joueur actif : un téléphone qui n’est pas
 * le joueur actif (message tardif, état en retard) retombe sur « attente », donc sans aucun bouton de tour.
 * Le dé d’ordre n’existe que pendant l’ordre de passage.
 */
export function actionAffichable(etat: EtatPublic, prive: EtatPrive): ActionAttendue | null {
  const a = prive.actionAttendue;
  if (!a) return null;
  if (a.type === "de_ordre") return etat.phase === "ordre_passage" ? a : { type: "attente" };
  if (ACTIONS_DE_TOUR.has(a.type) && !estMonTour(etat, prive)) return { type: "attente" };
  return a;
}

export interface Vibreur {
  /** À appeler à chaque rendu avec « est-ce mon tour ? » : vibre au passage de faux à vrai. */
  maj(monTour: boolean): boolean;
}

/** Vibre une fois quand le tour arrive (jamais à la première observation, ni deux fois de suite). */
export function creerVibreur(vibrer: (ms: number) => void, dureeMs = 200): Vibreur {
  let avant: boolean | null = null;
  return {
    maj(monTour) {
      const arrive = avant === false && monTour;
      avant = monTour;
      if (arrive) vibrer(dureeMs);
      return arrive;
    },
  };
}

export interface ChoixRoute {
  /** Prochaine case choisie à l’embranchement (c’est ce que le serveur attend). */
  prochaineCase: IdCase;
  libelle: string;
  parDefaut: boolean;
  /** Nombre de cases de la suite probable annoncée, prochaine case comprise. */
  etapes: number;
}

export function choixDeRoute(action: Extract<ActionAttendue, { type: "route" }>): ChoixRoute[] {
  return action.choix.map((c) => ({
    prochaineCase: c.direction,
    libelle: c.libelle,
    parDefaut: c.direction === action.parDefaut,
    etapes: Math.max(1, c.chemin?.length ?? 1),
  }));
}

/** Le choix envoie la prochaine case, jamais la case d’arrivée du déplacement. */
export function actionChoisirRoute(choix: ChoixRoute): ActionJoueur {
  return { type: "choisir_route", direction: choix.prochaineCase };
}

/** Rang de passage (1 = premier) d’un joueur, ou null tant que l’ordre n’est pas fixé. */
export function rangDePassage(etat: EtatPublic, joueurId: string): number | null {
  const i = etat.ordre.indexOf(joueurId);
  return i >= 0 ? i + 1 : null;
}

/** « 3 pas », « 1 pas » ; null si le dé n’est pas encore lancé. */
export function libellePas(restants: number | null): string | null {
  if (restants === null) return null;
  return `${restants} ${restants > 1 ? "pas" : "pas"}`;
}
