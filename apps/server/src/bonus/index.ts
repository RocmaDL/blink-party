// Registre des catégories de Blinks filants. Ajouter une catégorie : créer son fichier, l’importer ici et l’ajouter à la liste.
import { casseCou } from "./casse-cou.js";
import { cibleFidele } from "./cible-fidele.js";
import { chasseurDeBlink } from "./chasseur-de-blink.js";
import { collectionneur } from "./collectionneur.js";
import type { ModuleBonus } from "./contrat.js";
import { gachette } from "./gachette.js";
import { grosDepensier } from "./gros-depensier.js";
import { pickpocket } from "./pickpocket.js";
import { regulier } from "./regulier.js";
import { roiDesMiniJeux } from "./roi-des-mini-jeux.js";
import { sansFaute } from "./sans-faute.js";
import { tirelire } from "./tirelire.js";
import { voyageur } from "./voyageur.js";

const MODULES: ModuleBonus[] = [
  roiDesMiniJeux,
  regulier,
  grosDepensier,
  tirelire,
  gachette,
  cibleFidele,
  collectionneur,
  voyageur,
  casseCou,
  pickpocket,
  chasseurDeBlink,
  sansFaute,
];

export const REGISTRE_BONUS: ReadonlyMap<string, ModuleBonus> = new Map(MODULES.map((m) => [m.id, m]));
