// La liste des critères de qualité d’un mini-jeu : une seule source, scripts/mini-jeu/criteres.json, lue par le banc, par
// la commande « npm run verifier-mini-jeu » et par le document docs/mini-jeux/normes.md.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export interface Critere {
  id: string;
  groupe: string;
  par: "tests" | "navigateur" | "commande" | "œil";
  titre: string;
  regle: string;
  comment: string;
  corriger: string;
  famille?: string;
  minimum?: number;
  pourquoi?: string;
}

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
export const CRITERES = (JSON.parse(readFileSync(join(RACINE, "scripts/mini-jeu/criteres.json"), "utf8")) as { criteres: Critere[] }).criteres;
