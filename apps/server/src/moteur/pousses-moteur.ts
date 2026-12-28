// Les Pousses : une Graine plantée sur une case bleue ou rouge devient une Pousse à la couleur de son propriétaire. Qui
// passe dessus ou s’y arrête lui verse un péage (ce qu’il a, s’il a moins). Deux au plus par joueur : la plus ancienne fane.
import { dureeMs, type IdCase, type IdJoueur } from "@blink/shared";
import { facteurDuSoir } from "./crepuscule-moteur.js";
import { typeCase } from "./evolution-moteur.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat, PousseEtat } from "./types.js";

export function pousseSur(p: Partie, caseId: IdCase): PousseEtat | null {
  return p.s.pousses.find((x) => x.caseId === caseId) ?? null;
}

/** Ce que coûte une Pousse en ce moment. */
export function montantPeage(p: Partie): number {
  return p.reglages.attractions.pousses.peage * facteurDuSoir(p);
}

/** Pourquoi on ne peut pas planter ici, ou null. */
export function empechementPousse(p: Partie, caseId: IdCase | null): string | null {
  const type = caseId ? typeCase(p, caseId) : null;
  if (!caseId || (type !== "bleue" && type !== "rouge")) return "Une Graine se plante sur une case bleue ou rouge.";
  return pousseSur(p, caseId) ? "Il y a déjà une Pousse sur cette case." : null;
}

export function planterPousse(p: Partie, joueurId: IdJoueur, caseId: IdCase): void {
  // Rangées de la plus ancienne à la plus récente : les premières laissent leur place.
  const siennes = p.s.pousses.filter((x) => x.joueurId === joueurId);
  const enTrop = siennes.length + 1 - p.reglages.attractions.pousses.par_joueur;
  for (const vieille of siennes.slice(0, Math.max(0, enTrop))) fanerPousse(p, vieille.caseId);
  p.s.pousses.push({ caseId, joueurId });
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
  const montant = Math.min(j.pieces, montantPeage(p));
  if (montant <= 0) return 0;
  p.evenement({ type: "peage", joueurId: j.id, proprietaireId: pousse.joueurId, caseId, montant });
  p.api.transfererPieces(j.id, pousse.joueurId, montant, "Pousse");
  return dureeMs("pousse_peage");
}
