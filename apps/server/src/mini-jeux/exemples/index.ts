// Mini-jeux d’EXEMPLE (documentation et mode de développement). Jamais au registre de production : voir ../index.ts.
import type { ModuleMiniJeu } from "../contrat.js";
import { cibles } from "./cibles.js";
import { ciblesGodot } from "./cibles-godot.js";

export const MODULES_EXEMPLES: readonly ModuleMiniJeu[] = [cibles, ciblesGodot];
