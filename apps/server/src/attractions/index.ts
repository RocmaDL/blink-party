// Registre des attractions. En ajouter une : créer son fichier dans ce dossier, l’importer ici, l’ajouter à la liste, puis
// lui donner ses réglages (`attractions` de reglages.json), sa notion (moteur/notions.ts) et son identifiant (IdAttraction).
import type { IdAttraction, TypeCase } from "@blink/shared";
import type { ModuleAttraction } from "./contrat.js";
import { cueillette } from "./cueillette.js";
import { lunette } from "./lunette.js";
import { pie } from "./pie.js";
import { serre } from "./serre.js";

const MODULES: ModuleAttraction[] = [serre, lunette, pie, cueillette];

export const REGISTRE_ATTRACTIONS: ReadonlyMap<IdAttraction, ModuleAttraction> = new Map(MODULES.map((m) => [m.id, m]));

export function attractionDeCase(type: TypeCase): ModuleAttraction | null {
  return MODULES.find((m) => m.typeCase === type) ?? null;
}

export type { ContexteAttraction, ModuleAttraction } from "./contrat.js";
