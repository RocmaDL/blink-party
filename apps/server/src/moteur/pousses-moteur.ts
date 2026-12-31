// Les Pousses : une Graine plantée sur une case bleue ou rouge devient une Pousse à la couleur de son propriétaire. Qui
// passe dessus ou s’y arrête lui verse un péage (ce qu’il a, s’il a moins). Elle grandit à chaque tour de table (semis, pousse,
// citrouille) et son péage avec elle, sauf sur l’ancien plateau. Deux au plus par joueur, une seule dès cinq joueurs : la plus
// ancienne fane.
import { aMecanique, dureeMs, poussesGrandissent, type IdCase, type IdJoueur, type StadePousse } from "@blink/shared";
import { facteurDuSoir } from "./crepuscule-moteur.js";
import { typeCase } from "./evolution-moteur.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat, PousseEtat } from "./types.js";

/** Plante-t-on des Pousses sur ce plateau ? */
export function poussesActives(p: Partie): boolean {
  return p.reglages.attractions.actif && aMecanique(p.graphe.plateau, "pousses");
}

export function pousseSur(p: Partie, caseId: IdCase): PousseEtat | null {
  return p.s.pousses.find((x) => x.caseId === caseId) ?? null;
}

/** Les Pousses de cette partie grandissent-elles ? */
function grandissent(p: Partie): boolean {
  return poussesGrandissent(p.graphe.plateau);
}

/** Tour qu’une Pousse plantée maintenant retiendra : rien là où elle ne grandit pas. */
export function tourDePlantation(p: Partie): Pick<PousseEtat, "tour"> {
  return grandissent(p) ? { tour: p.s.tour } : {};
}

/** 1 semis, 2 pousse, 3 citrouille : un stade de plus à chaque tour de table. Sans âge, elle reste une pousse. */
export function stadePousse(p: Partie, pousse: Pick<PousseEtat, "tour">, tour = p.s.tour): StadePousse {
  if (pousse.tour === undefined || !grandissent(p)) return 2;
  return Math.min(3, Math.max(1, tour - pousse.tour + 1)) as StadePousse;
}

/** Ce que coûte cette Pousse en ce moment, ou à un autre tour de table. */
export function montantPeage(p: Partie, pousse: Pick<PousseEtat, "tour">, tour = p.s.tour): number {
  const { peage, stades } = p.reglages.attractions.pousses;
  const base = pousse.tour === undefined || !grandissent(p) ? peage : stades[stadePousse(p, pousse, tour) - 1]!;
  return base * facteurDuSoir(p, tour);
}

/** Ce que rapporte une Pousse en ce moment, stade après stade ; un seul montant là où elle ne grandit pas. */
export function peagesPousse(p: Partie): number[] {
  const { peage, stades } = p.reglages.attractions.pousses;
  return (grandissent(p) ? stades : [peage]).map((n) => n * facteurDuSoir(p));
}

/** L’astuce de la Serre : les deux petits plateaux n’ont pas la même règle que l’ancien, donc pas la même phrase. */
export function notionDeLaSerre(p: Partie): "pousse" | "serre" {
  return grandissent(p) ? "pousse" : "serre";
}

/** Premier tour, et une Serre déjà ouverte : aucune nouveauté ne l’annoncera, l’annonce du tour s’en charge. */
export function serreDesLeDepart(p: Partie): boolean {
  return p.s.tour === 1 && p.reglages.evolution.actif && poussesActives(p) && p.graphe.ids.some((c) => typeCase(p, c) === "serre");
}

/** Combien de Pousses un joueur peut avoir : une seule dès cinq joueurs, pour garder la moitié des cases libres. */
export function poussesParJoueur(p: Partie): number {
  const { par_joueur, par_joueur_des_5 } = p.reglages.attractions.pousses;
  return grandissent(p) && p.actifs().length >= 5 ? par_joueur_des_5 : par_joueur;
}

/**
 * Celle qui fanerait si ce joueur en plantait une de plus : sa plus ancienne, une seule. Un cinquième joueur qui arrive baisse la
 * limite, mais ne coûte pas deux Pousses à qui en avait deux.
 */
export function poussesEnTrop(p: Partie, joueurId: IdJoueur): PousseEtat[] {
  const siennes = p.s.pousses.filter((x) => x.joueurId === joueurId);
  return siennes.length >= poussesParJoueur(p) ? siennes.slice(0, 1) : [];
}

/** Pourquoi on ne peut pas planter ici, ou null. */
export function empechementPousse(p: Partie, caseId: IdCase | null): string | null {
  const type = caseId ? typeCase(p, caseId) : null;
  if (!caseId || (type !== "bleue" && type !== "rouge")) return "Une Graine se plante sur une case bleue ou rouge.";
  return pousseSur(p, caseId) ? "Il y a déjà une Pousse sur cette case." : null;
}

export function planterPousse(p: Partie, joueurId: IdJoueur, caseId: IdCase): void {
  for (const vieille of poussesEnTrop(p, joueurId)) fanerPousse(p, vieille.caseId);
  p.s.pousses.push({ caseId, joueurId, ...tourDePlantation(p) });
  p.evenement({ type: "pousse", joueurId, caseId, temps: "plantee" });
  p.signaler();
}

export function fanerPousse(p: Partie, caseId: IdCase): void {
  const pousse = pousseSur(p, caseId);
  if (!pousse) return;
  p.s.pousses = p.s.pousses.filter((x) => x !== pousse);
  p.evenement({ type: "pousse", joueurId: pousse.joueurId, caseId, temps: "fanee" });
  p.signaler();
}

/** Un joueur retiré de la partie ne touche plus rien : ses Pousses fanent. */
export function fanerPoussesDe(p: Partie, joueurId: IdJoueur): void {
  for (const { caseId } of p.s.pousses.filter((x) => x.joueurId === joueurId)) fanerPousse(p, caseId);
}

/** Le pion entre sur une case : péage au propriétaire de sa Pousse. Renvoie le temps à laisser à la télé (ms). */
export function payerPeage(p: Partie, j: JoueurEtat, caseId: IdCase): number {
  const pousse = pousseSur(p, caseId);
  if (!pousse || pousse.joueurId === j.id) return 0;
  const montant = Math.min(j.pieces, montantPeage(p, pousse));
  if (montant <= 0) return 0;
  p.evenement({ type: "peage", joueurId: j.id, proprietaireId: pousse.joueurId, caseId, montant });
  p.api.transfererPieces(j.id, pousse.joueurId, montant, "Pousse");
  return dureeMs("pousse_peage");
}
