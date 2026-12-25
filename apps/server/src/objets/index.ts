// Registre des objets. Ajouter un objet : créer son fichier dans ce dossier, l’importer ici, l’ajouter à la liste,
// puis lui donner une entrée (prix, actif) dans reglages.json et son identifiant dans OBJETS de @blink/shared.
import type { IdObjet } from "@blink/shared";
import { ancre } from "./ancre.js";
import { bouclier } from "./bouclier.js";
import { cleNavette } from "./cle-navette.js";
import type { ModuleObjet } from "./contrat.js";
import { deChoisi } from "./de-choisi.js";
import { deDouble } from "./de-double.js";
import { demiTour } from "./demi-tour.js";
import { echangeur } from "./echangeur.js";
import { graine } from "./graine.js";
import { mainBaladeuse } from "./main-baladeuse.js";
import { peauDeBanane } from "./peau-de-banane.js";

const MODULES: ModuleObjet[] = [deDouble, deChoisi, demiTour, cleNavette, mainBaladeuse, ancre, peauDeBanane, echangeur, bouclier, graine];

export const REGISTRE_OBJETS: ReadonlyMap<IdObjet, ModuleObjet> = new Map(MODULES.map((m) => [m.id, m]));

export type { ContexteObjet, ModuleObjet } from "./contrat.js";
