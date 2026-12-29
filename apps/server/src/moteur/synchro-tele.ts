// Synchronisation avec la télé (spec de la refonte, section 6) : pour chaque étape à montrer, le serveur attend que
// la télé réponde « fini » (message client `tele:fini`). Il ne bloque jamais :
//  - télé muette : délai de secours = durée prévue + RYTHME.secours_marge ;
//  - aucune télé connectée, ou aucune qui ait son plateau 3D : durée prévue seule ;
//  - étape sans événement à montrer (`ids` vide) : durée prévue seule.
// Un joueur réfléchit aussi longtemps qu’il veut : la télé finit souvent de jouer avant que le serveur n’attende quoi que ce
// soit (un objet utilisé avant le dé). Ces « fini » en avance sont gardés, et l’attente suivante ne porte que sur le reste.
import { RYTHME } from "@blink/shared";
import type { Minuteur } from "./horloge.js";
import type { Partie } from "./partie.js";

/** Attente en cours : une seule à la fois (l’étape suivante n’est lancée que par `suite`). Hors état sérialisé. */
export interface AttenteTele {
  ids: string[];
  recus: Set<string>;
  debutMs: number;
  dureePrevueMs: number;
  suite: () => void;
  minuteur: Minuteur | null;
}

/** Nombre de « fini » reçus en avance que l’on garde. */
const FINIS_GARDES = 50;

/** Délai (ms) restant avant que le serveur avance seul, selon la présence d’une télé. */
function delaiRestantMs(p: Partie, a: AttenteTele): number {
  const total = a.ids.length === 0 || !p.teleRepond ? a.dureePrevueMs : a.dureePrevueMs + RYTHME.secours_marge * 1000;
  return Math.max(0, total - (p.horloge.maintenant() - a.debutMs));
}

function planifierSecours(p: Partie, a: AttenteTele): void {
  a.minuteur?.annuler();
  a.minuteur = p.planifier(delaiRestantMs(p, a), () => terminer(p, a));
}

function terminer(p: Partie, a: AttenteTele): void {
  if (p.attenteTele !== a) return;
  p.attenteTele = null;
  a.minuteur?.annuler();
  // la notion du lot a été lue : la télé ne doit plus l’afficher pendant l’étape suivante (qui peut en présenter une autre)
  if (p.s.notionEnCours) p.s.notionEnCours = null;
  a.suite();
}

/**
 * Appelle `suite` quand la télé a répondu `fini` pour tous les `ids`, ou au délai de secours (voir plus haut).
 * Doit être appelée dans une transaction du moteur.
 */
export function attendreTele(p: Partie, ids: string[], dureePrevueMs: number, suite: () => void): void {
  p.attenteTele?.minuteur?.annuler();
  // Une notion présentée dans ce lot (voir `notions.ts`) : sa lecture allonge l’attente, et la télé l’acquitte aussi.
  const lot = p.notionLot;
  p.notionLot = null;
  const dejaJoue = (id: string): boolean => p.finisTele.includes(id);
  const notion = lot && !lot.ids.every(dejaJoue) ? lot : null; // lue pendant que le joueur choisissait : plus rien à attendre
  const tous = notion ? [...ids, ...notion.ids.filter((id) => !ids.includes(id))] : [...ids];
  const reste = tous.filter((id) => !dejaJoue(id));
  const dureeMs = tous.length > 0 && reste.length === 0 ? 0 : dureePrevueMs + (notion?.dureeMs ?? 0);
  const attente: AttenteTele = { ids: reste, recus: new Set(), debutMs: p.horloge.maintenant(), dureePrevueMs: dureeMs, suite, minuteur: null };
  p.attenteTele = attente;
  planifierSecours(p, attente);
}

/** La télé a fini de jouer ces événements. Un « fini » partiel ne suffit pas ; celui que l’on n’attend pas (encore) est gardé. */
export function recevoirFiniTele(p: Partie, ids: string[]): void {
  const a = p.attenteTele;
  const enAvance: string[] = [];
  for (const id of ids) {
    if (a?.ids.includes(id)) a.recus.add(id);
    else if (!p.finisTele.includes(id)) enAvance.push(id);
  }
  p.finisTele = [...p.finisTele, ...enAvance].slice(-FINIS_GARDES);
  verifierAttenteTele(p);
}

/** Termine l’attente si la télé a tout joué. Pendant la pause de secours, elle attend la reprise. */
export function verifierAttenteTele(p: Partie): void {
  const a = p.attenteTele;
  if (a && !p.enPause && a.ids.length > 0 && a.ids.every((id) => a.recus.has(id))) terminer(p, a);
}

/** La présence d’une télé a changé : l’attente en cours recalcule son délai de secours. */
export function replanifierAttenteTele(p: Partie): void {
  const a = p.attenteTele;
  if (a) planifierSecours(p, a);
}
