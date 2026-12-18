// Registre des événements Chaos. Ajouter un événement : créer son fichier, l’importer ici, l’ajouter à la liste
// et lui donner une entrée (id, poids) dans reglages.json.
import { aubaineDernier } from "./aubaine-dernier.js";
import { blinkSenvole } from "./blink-senvole.js";
import { cadeauMystere } from "./cadeau-mystere.js";
import type { ModuleChaos } from "./contrat.js";
import { detteEffacee } from "./dette-effacee.js";
import { echangePieces } from "./echange-pieces.js";
import { echangePlaces } from "./echange-places.js";
import { facture } from "./facture.js";
import { pluie } from "./pluie.js";
import { potCommun } from "./pot-commun.js";
import { recul } from "./recul.js";
import { tarte } from "./tarte.js";
import { taxePremier } from "./taxe-premier.js";
import { teleport } from "./teleport.js";
import { tournee } from "./tournee.js";

const MODULES: ModuleChaos[] = [
  pluie,
  facture,
  tarte,
  echangePieces,
  tournee,
  teleport,
  recul,
  potCommun,
  cadeauMystere,
  taxePremier,
  aubaineDernier,
  blinkSenvole,
  echangePlaces,
  detteEffacee,
];

export const REGISTRE_CHAOS: ReadonlyMap<string, ModuleChaos> = new Map(MODULES.map((m) => [m.id, m]));
