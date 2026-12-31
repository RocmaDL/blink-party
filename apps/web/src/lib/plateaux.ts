// Les plateaux proposés au lobby, et comment nommer le choix du Capitaine. Le même texte au téléphone et à la télé.

import { PLATEAUX_PROPOSES, plateauParId, type ChoixPlateau } from "@blink/shared";

/** Les choix du Capitaine, dans l’ordre où on les montre. */
export const CHOIX_PLATEAU: readonly { id: ChoixPlateau; nom: string }[] = [
  ...PLATEAUX_PROPOSES.map((id) => ({ id, nom: plateauParId(id)?.nom ?? id })),
  { id: "hasard", nom: "Au hasard" },
];

/**
 * « Port-Brume », « Plateau au hasard ». Null si la partie date d’avant ce choix, ou si cette page ne connaît pas ce plateau.
 * Le plateau tiré au sort ne se dit pas ici : on le découvre au départ.
 */
export function nomDuChoix(choix: ChoixPlateau | undefined): string | null {
  return choix === "hasard" ? "Plateau au hasard" : (CHOIX_PLATEAU.find((c) => c.id === choix)?.nom ?? null);
}
