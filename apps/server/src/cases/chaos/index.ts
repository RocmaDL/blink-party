// Registre des événements Chaos. Ajouter un événement : créer son fichier, l’importer ici, l’ajouter à la liste
// et lui donner une entrée (id, poids) dans reglages.json.
import { blinkCadeau } from "./blink-cadeau.js";
import { blinkPerdu } from "./blink-perdu.js";
import { blinkSenvole } from "./blink-senvole.js";
import { bombe } from "./bombe.js";
import { boulet } from "./boulet.js";
import { braquage } from "./braquage.js";
import { cadeauMystere } from "./cadeau-mystere.js";
import type { ContexteChaos, ModuleChaos } from "./contrat.js";
import { impot } from "./impot.js";
import { jackpot } from "./jackpot.js";
import { pluie } from "./pluie.js";
import { prison } from "./prison.js";
import { purge } from "./purge.js";
import { recul } from "./recul.js";
import { rejoue } from "./rejoue.js";
import { retourDepart } from "./retour-depart.js";
import { robin } from "./robin.js";
import { teleportBlink } from "./teleport-blink.js";
import { trocTotal } from "./troc-total.js";

const MODULES: ModuleChaos[] = [
  // Mauvais
  braquage,
  retourDepart,
  blinkPerdu,
  purge,
  impot,
  trocTotal,
  bombe,
  boulet,
  prison,
  recul,
  blinkSenvole,
  // Bons
  jackpot,
  robin,
  rejoue,
  blinkCadeau,
  pluie,
  teleportBlink,
  cadeauMystere,
];

export const REGISTRE_CHAOS: ReadonlyMap<string, ModuleChaos> = new Map(MODULES.map((m) => [m.id, m]));

/** Annonce l’événement, puis l’applique : la télé joue l’alerte avant de montrer ce qu’elle fait. */
export function declencherChaos(module: ModuleChaos, ctx: ContexteChaos): void {
  const { api, joueur } = ctx;
  const sort = module.preparer(ctx);
  api.evenement({ type: "chaos", joueurId: joueur.id, evenementChaos: module.id, libelle: module.nom, description: sort.description, bon: module.bon });
  joueur.chaos = { ...joueur.chaos, dernierMauvais: !module.bon };
  sort.appliquer();
}
