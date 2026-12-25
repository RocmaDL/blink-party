// Registre des événements du plateau. Ajouter un événement : son identifiant dans `IdEvenement` (@blink/shared), son
// fichier ici, sa ligne dans la liste, et une entrée { actif, poids, … } sous `evenements.liste` des deux reglages.json.
import type { IdEvenement } from "@blink/shared";
import { blinkBrade } from "./blink-brade.js";
import { citrouilleGeante } from "./citrouille-geante.js";
import { colisPerdu } from "./colis-perdu.js";
import type { ModuleEvenement } from "./contrat.js";
import { floraison } from "./floraison.js";
import { grandArrosage } from "./grand-arrosage.js";
import { grandDepart } from "./grand-depart.js";
import { jourBleu } from "./jour-bleu.js";
import { panierGarni } from "./panier-garni.js";
import { unDePourTous } from "./un-de-pour-tous.js";
import { ventDansLeDos } from "./vent-dans-le-dos.js";
import { voteBlink } from "./vote-blink.js";

const MODULES: ModuleEvenement[] = [
  panierGarni,
  grandDepart,
  blinkBrade,
  jourBleu,
  floraison,
  colisPerdu,
  grandArrosage,
  ventDansLeDos,
  citrouilleGeante,
  voteBlink,
  unDePourTous,
];

export const REGISTRE_EVENEMENTS: ReadonlyMap<IdEvenement, ModuleEvenement> = new Map(MODULES.map((m) => [m.id, m]));
