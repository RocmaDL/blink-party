// Où un bot plante sa Graine. Tant qu’il a de la place, partout où c’est permis ; quand sa plus vieille Pousse doit faner, il compare
// ce que chacune lui rapporterait, au péage du tour où chaque adversaire arriverait dessus.
import { poussesGrandissent, type IdCase, type IdJoueur } from "@blink/shared";
import type { Partie } from "../moteur/partie.js";
import { montantPeage, poussesEnTrop, tourDePlantation } from "../moteur/pousses-moteur.js";
import type { PousseEtat } from "../moteur/types.js";

/** Cases parcourues en un tour, à un dé. */
const PAS_MOYEN = 3.5;

/** Ce que verseraient les adversaires à leur prochain passage, s’il arrive avant la fin de la partie. */
function rapport(p: Partie, joueurId: IdJoueur, pousse: Pick<PousseEtat, "caseId" | "tour">): number {
  let total = 0;
  for (const j of p.actifs()) {
    if (j.id === joueurId || !j.position) continue;
    // Déjà dessus : il ne paiera qu’après un tour complet.
    const pas = p.graphe.distance(j.position, pousse.caseId) || p.graphe.destinations().length;
    const tour = p.s.tour + Math.round(pas / PAS_MOYEN);
    if (tour <= p.s.toursTotal) total += montantPeage(p, pousse, tour);
  }
  return total;
}

export function vautLaPeineDePlanter(p: Partie, joueurId: IdJoueur, caseId: IdCase): boolean {
  if (!poussesGrandissent(p.graphe.plateau)) return true;
  const perdu = poussesEnTrop(p, joueurId).reduce((n, x) => n + rapport(p, joueurId, x), 0);
  return perdu === 0 || rapport(p, joueurId, { caseId, ...tourDePlantation(p) }) > perdu;
}
