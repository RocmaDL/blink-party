// Embranchements (étape « route ») : le pion s’arrête au carrefour et le joueur choisit la prochaine case.
import type { CoteTournesol, IdCase, TypeCase } from "@blink/shared";
import { estAbsent } from "./attente-moteur.js";
import { LIBELLE_QUARTIER, dureeMs, navettesOuvertesAuTour, palierTournesol } from "@blink/shared";
import { peutAcheterBlink } from "./blink-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { evenementActif } from "./evenements-effets.js";
import { estOuverte, typeCase } from "./evolution-moteur.js";
import type { Partie } from "./partie.js";
import type { GraphePlateau, Sens } from "./plateau.js";
import { attendreTele } from "./synchro-tele.js";
import { avancerEtape, continuerDeplacement } from "./tour-joueur.js";
import { coteOuvert, payerTournesol } from "./tournesol-moteur.js";
import type { JoueurEtat, RouteCandidate } from "./types.js";

/**
 * Navettes ouvertes, dans l’ordre d’annonce : celles du tour (`navettes_ouvertes`), ou les trois avec la Clé de navette
 * ou pendant l’événement « Grand départ ». Aucune sur un plateau sans navettes, ni avant qu’elles n’y arrivent.
 */
export function listeNavettesOuvertes(p: Partie, j: JoueurEtat | null = null): number[] {
  if (!p.graphe.aDesNavettes() || !estOuverte(p, "navettes")) return [];
  return navettesOuvertesAuTour(p.s.tour, j?.tour.modif.cleNavette || evenementActif(p, "grand_depart") ? 3 : p.reglages.navettes_ouvertes);
}

export function navettesOuvertes(p: Partie, j: JoueurEtat): Set<number> {
  return new Set(listeNavettesOuvertes(p, j));
}

export function sensDe(j: JoueurEtat): Sens {
  return j.tour.modif.demiTour ? "arriere" : "avant";
}

/** Une sortie de la case où se trouve le pion. `prix` : il faut payer pour tourner le Tournesol de ce côté. */
export interface Sortie {
  suivante: IdCase;
  aiguillage?: CoteTournesol;
  prix?: number;
}

/**
 * Sorties proposées au joueur : celles qui sont ouvertes, et la sortie fermée de la Clairière s’il peut payer. Un absent
 * n’achète rien : on ne la lui propose pas. Avant son palier (`palierTournesol`), le Tournesol tourne seul et ne se paie pas.
 * À reculons, il ne compte pas.
 */
export function sortiesPour(p: Partie, j: JoueurEtat): Sortie[] {
  if (!j.position) return [];
  const cote = coteOuvert(p);
  const { prix } = p.reglages.attractions.tournesol;
  const payant = estOuverte(p, palierTournesol(p.graphe.plateau)) && j.pieces >= prix && !estAbsent(j);
  return p.graphe.sorties(j.position, sensDe(j), navettesOuvertes(p, j)).flatMap(({ vers, aiguillage }): Sortie[] => {
    if (aiguillage === null || cote === null) return [{ suivante: vers }];
    if (aiguillage === cote) return [{ suivante: vers, aiguillage }];
    return payant ? [{ suivante: vers, aiguillage, prix }] : [];
  });
}

/** Ce qu’une route croise d’utile, dans l’ordre où on le dit. */
const CROISEMENTS: [TypeCase, string][] = [
  ["serre", "la Serre"],
  ["lunette", "la Lunette"],
  ["vol_blink", "la Pie"],
  ["cueillette", "la Cueillette"],
  ["boutique", "la boutique"],
];

/** Nom d’une route sur un plateau sans table de noms (`nomsRoutes`). */
function natureRoute(graphe: GraphePlateau, chemin: IdCase[], depuis: IdCase | null): string {
  const etapes = depuis === null ? chemin : [depuis, ...chemin];
  const navette = etapes.some((c, i) => (i === 0 ? graphe.navetteDeCase(c) : graphe.navetteDuPas(etapes[i - 1] as IdCase, c)) !== null);
  return navette ? "Navette" : chemin.some((c) => /^B\d/.test(c)) ? "Détour" : "Route principale";
}

/**
 * Libellé court d’une route, sans identifiant de case : son nom (celui de la flèche à la télé), où elle mène si le nom ne le
 * dit pas, le nombre de cases, ce qu’elle croise. Exemples : « Route principale · vers le Port · 4 cases · passe par le
 * Blink », « Vers la Serre · 3 cases · passe par la Serre », « Tourner le Tournesol · vers le Verger · 4 cases ».
 * `type` : ce que chaque case est en ce moment, pour ne rien annoncer d’encore fermé.
 */
export function libelleChemin(
  graphe: GraphePlateau,
  chemin: IdCase[],
  caseBlink: IdCase,
  depuis: IdCase | null = null,
  prix?: number,
  type: (caseId: IdCase) => TypeCase = (c) => graphe.type(c),
): string {
  const nomme = depuis === null ? undefined : graphe.plateau.nomsRoutes?.[`${depuis}>${chemin[0]}`];
  const ferme = CROISEMENTS.some(([t, lieu]) => nomme?.endsWith(lieu) && graphe.ids.some((c) => graphe.type(c) === t && type(c) !== t));
  const nom = ferme ? "Détour" : (nomme ?? natureRoute(graphe, chemin, depuis));
  const derniere = chemin[chemin.length - 1] as IdCase;
  const arrivee = graphe.plateau.cases.find((c) => c.id === derniere)?.quartier;
  const parties: string[] = [];
  if (prix !== undefined) parties.push("Tourner le Tournesol", nom.charAt(0).toLowerCase() + nom.slice(1));
  else {
    parties.push(nom);
    if (arrivee && !/(^| )vers /i.test(nom)) parties.push(`vers ${LIBELLE_QUARTIER[arrivee]}`);
  }
  parties.push(`${chemin.length} case${chemin.length > 1 ? "s" : ""}`);
  if (chemin.includes(caseBlink)) parties.push("passe par le Blink");
  for (const [croise, lieu] of CROISEMENTS) if (chemin.some((c) => type(c) === croise)) parties.push(`passe par ${lieu}`);
  if (type(derniere) === "citerne") parties.push("finit sur la Citerne");
  return parties.join(" · ");
}

/**
 * Clé de classement d’une suite de cases (plus petit = meilleur) : celle qui passe par le Blink si le joueur peut
 * l’acheter, sinon celle qui finit au plus près du Blink, sinon celle qui prend le moins de navettes.
 */
function cleChemin(p: Partie, j: JoueurEtat, chemin: IdCase[]): number[] {
  const blink = p.s.caseBlink;
  const achetable = peutAcheterBlink(p, j);
  const navettes = chemin.filter((c, i) => p.graphe.navetteDuPas(i === 0 ? (j.position ?? c) : (chemin[i - 1] as IdCase), c) !== null).length;
  return [achetable && chemin.includes(blink) ? 0 : 1, p.graphe.distance(chemin[chemin.length - 1] ?? "", blink), navettes];
}

function comparerCles(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] as number) - (b[i] as number);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Choix possibles à l’embranchement où se trouve le joueur : une entrée par prochaine case, avec la meilleure suite
 * de cases (sur les `pasRestants` à parcourir) qui part de ce choix.
 */
export function calculerChoixRoute(p: Partie, j: JoueurEtat): RouteCandidate[] {
  if (!j.position) return [];
  const depuis = j.position;
  const restants = p.s.pasRestants ?? 0;
  if (restants <= 0) return [];
  const sens = sensDe(j);
  const ouvertes = navettesOuvertes(p, j);
  const choix: RouteCandidate[] = [];
  for (const { suivante, aiguillage, prix } of sortiesPour(p, j)) {
    // Après un paiement, le Tournesol regarde de ce côté-là : la suite de la route en tient compte.
    const cote = prix === undefined ? coteOuvert(p) : (aiguillage ?? null);
    const suites = p.graphe.routes(suivante, restants - 1, sens, ouvertes, cote).map((c) => [suivante, ...c]);
    const chemin = suites.sort((a, b) => comparerCles(cleChemin(p, j, a), cleChemin(p, j, b)))[0];
    if (!chemin) continue;
    choix.push({
      suivante,
      chemin,
      libelle: libelleChemin(p.graphe, chemin, p.s.caseBlink, depuis, prix, (c) => typeCase(p, c)),
      ...(aiguillage ? { aiguillage } : {}),
      ...(prix === undefined ? {} : { prix }),
    });
  }
  return choix;
}

/** Prochaine case par défaut parmi les choix en cours (voir `cleChemin`). Le serveur ne dépense jamais à la place du joueur. */
export function routeParDefaut(p: Partie, j: JoueurEtat): IdCase {
  const gratuites = j.tour.routes.filter((x) => x.prix === undefined);
  const routes = gratuites.length > 0 ? gratuites : j.tour.routes;
  const premiere = routes[0];
  if (!premiere) return j.position ?? "";
  const classees = [...routes].sort((a, b) => comparerCles(cleChemin(p, j, a.chemin), cleChemin(p, j, b.chemin)));
  return (classees[0] ?? premiere).suivante;
}

export function choisirRoute(p: Partie, j: JoueurEtat, direction: IdCase): void {
  if (p.s.phase !== "tour_joueur" || p.s.joueurActifId !== j.id) throw new ErreurJeu("pas_ton_tour", "Ce n’est pas ton tour.");
  if (p.s.etape !== "route") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de choisir ta route.");
  const route = j.tour.routes.find((r) => r.suivante === direction);
  if (!route) throw new ErreurJeu("route_invalide", "Cette route n’existe pas.");
  if (route.prix !== undefined && j.pieces < route.prix) throw new ErreurJeu("route_invalide", "Tu n’as plus assez de pièces pour tourner le Tournesol.");
  j.tour.routeChoisie = direction;
  j.tour.routes = [];
  p.signaler();
  if (route.prix === undefined || !route.aiguillage) {
    continuerDeplacement(p);
    return;
  }
  // Il paie : la télé montre le Tournesol qui tourne, puis le pion s’engage.
  p.annulerMinuteurs();
  const avant = p.s.compteurEvenements;
  payerTournesol(p, j.id, route.aiguillage);
  attendreTele(p, p.idsDepuis(avant), dureeMs("tournesol_tourne"), () => avancerEtape(p));
}
