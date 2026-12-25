// Ce que montre le panneau d’une attraction. Fonctions pures (testées avec `node --test`), sans React.
// Les réponses possibles, leur prix et la raison d’un refus viennent du serveur (`OptionAttraction`).

import type { ActionAttendue, AttractionPublique, EtatPrive, EtatPublic, OptionAttraction } from "@blink/shared";

export type Butin = "pieces" | "blink";

/** Ce que la Pie peut rapporter, et chez qui. `raison` : pourquoi personne ne convient, ou null s’il reste une victime. */
export interface ChoixPie {
  butin: Butin;
  victimes: OptionAttraction[];
  /** Le plus petit prix demandé, 0 si c’est gratuit. */
  prix: number;
  raison: string | null;
}

/** Une seule raison si toutes les options refusées ont la même, sinon une phrase qui vaut pour toutes. */
export function raisonCommune(options: readonly OptionAttraction[], sinon: string): string | null {
  if (options.some((o) => o.disponible)) return null;
  const raisons = new Set(options.map((o) => o.raison ?? sinon));
  return raisons.size === 1 ? [...raisons][0]! : sinon;
}

/** La Pie se joue en deux questions : quoi, puis à qui. */
export function choixPie(options: readonly OptionAttraction[]): ChoixPie[] {
  return (["pieces", "blink"] as const).map((butin) => {
    const victimes = options.filter((o) => o.id.startsWith(`${butin}:`));
    const prix = victimes.flatMap((o) => (o.prix === undefined ? [] : [o.prix]));
    return {
      butin,
      victimes,
      prix: prix.length === 0 ? 0 : Math.min(...prix),
      raison: victimes.length === 0 ? "Personne à viser" : raisonCommune(victimes, butin === "blink" ? "Aucun Blink à prendre" : "Aucune pièce à prendre"),
    };
  });
}

/** Pommes encore sur l’arbre, véreuse comprise. */
export const pommesRestantes = (c: NonNullable<AttractionPublique["cueillette"]>): number => Math.max(0, c.pommes - c.cueillies);

/**
 * L’attraction à garder à l’écran quand le serveur ne demande plus rien. Entre deux pommes, la télé joue la scène et
 * l’état public contient déjà la suite : le téléphone garde la dernière question telle quelle, pour ne rien dévoiler.
 */
export function attractionFigee(etat: EtatPublic, prive: EtatPrive, action: ActionAttendue | null, derniere: AttractionPublique | null): AttractionPublique | null {
  if (action?.type !== "attente" || etat.phase !== "tour_joueur" || etat.etape !== "attraction") return null;
  if (derniere?.id !== "cueillette" || derniere.joueurId !== prive.joueurId || etat.attraction?.id !== "cueillette" || etat.attraction.joueurId !== prive.joueurId) return null;
  return derniere;
}

/** « à la Pie », d’après le nom du serveur (« La Pie »). */
export const lieuDe = (attraction: Pick<AttractionPublique, "nom">): string => `à ${attraction.nom.replace(/^La /, "la ")}`;
