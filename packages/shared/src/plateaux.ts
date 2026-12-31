// Registre des plateaux : ceux que le Capitaine peut choisir au lobby, et ceux que le serveur sait encore charger.
import type { Plateau } from "./plateau.js";
import { PLATEAU_ANNEAU_NAVETTES } from "./plateau-anneau-navettes.js";
import { PLATEAU_PORT_BRUME } from "./plateau-port-brume.js";
import { PLATEAU_POTAGER_SATURNE } from "./plateau-potager-saturne.js";
import { PLATEAU_POTAGER } from "./plateau-potager.js";

/**
 * Tous les plateaux connus. `potager-saturne`, le grand (78 cases), réunit toutes les mécaniques des deux autres.
 * `anneau-navettes` ne sert qu’aux essais.
 */
export const PLATEAUX: readonly Plateau[] = [PLATEAU_POTAGER, PLATEAU_PORT_BRUME, PLATEAU_POTAGER_SATURNE, PLATEAU_ANNEAU_NAVETTES];

/** Plateaux proposés au lobby, dans l’ordre où on les montre : les deux moyens, puis le grand. */
export const PLATEAUX_PROPOSES = ["potager", "port-brume", "potager-saturne"] as const;

/** Choix du Capitaine. « hasard » : le serveur tire aussitôt un des plateaux proposés, et publie son identifiant. */
export type ChoixPlateau = (typeof PLATEAUX_PROPOSES)[number] | "hasard";

/** Le plateau de cet identifiant (`EtatPublic.plateau.id`), ou null s’il est inconnu. */
export function plateauParId(id: string | undefined): Plateau | null {
  return PLATEAUX.find((p) => p.id === id) ?? null;
}
