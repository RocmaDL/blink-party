// Registre des cases. Ajouter une case : créer son fichier dans ce dossier, l’importer ici et l’ajouter à la liste.
import type { TypeCase } from "@blink/shared";
import { caseBleue } from "./bleue.js";
import { caseBlink } from "./blink.js";
import { caseBoutique } from "./boutique.js";
import { caseCadeau } from "./cadeau.js";
import { caseChaos } from "./chaos-case.js";
import { caseCiterne } from "./citerne.js";
import type { ModuleCase } from "./contrat.js";
import { casePetite } from "./petite.js";
import { caseRouge } from "./rouge.js";
import { caseVolBlink } from "./vol-blink.js";

const MODULES: ModuleCase[] = [caseBleue, casePetite, caseRouge, caseBlink, caseBoutique, caseChaos, caseCadeau, caseVolBlink, caseCiterne];

export const REGISTRE_CASES: ReadonlyMap<TypeCase, ModuleCase> = new Map(MODULES.map((m) => [m.id, m]));

export type { ContexteCase, ModuleCase } from "./contrat.js";
