// Les deux questions qui arrêtent un pion en chemin (docs/superpowers/specs/2026-12-28-retours-soiree.md, §3 et §4) :
//   « blink » : le pion est sur le Blink et le joueur a de quoi le payer. Il l’achète ou le laisse.
//   « halte » : le pion est devant une Station ou une attraction où le joueur peut faire quelque chose. Il entre ou il passe ;
//               passer ne montre rien à la télé, le pion repart aussitôt.
// Ni l’une ni l’autre ne se pose pour rien, ni à un absent.
import type { ActionAttendue, IdCase, LieuHalte } from "@blink/shared";
import { attendreDecision } from "./attente-moteur.js";
import { attractionAVisiter, halteAttraction } from "./attraction-moteur.js";
import { peutAcheterBlink, prixBlinkJoueur } from "./blink-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { NOTIONS } from "./notions.js";
import type { Partie } from "./partie.js";
import { notionDeLaSerre } from "./pousses-moteur.js";
import { halteStation } from "./station-moteur.js";
import { entrerEtape, entrerLieu, laisserBlink, prendreBlink, reprendreCourse } from "./tour-joueur.js";
import type { HalteEtat, JoueurEtat } from "./types.js";

function exigerQuestion(p: Partie, j: JoueurEtat, ouverte: boolean): void {
  if (p.s.phase !== "tour_joueur" || p.s.joueurActifId !== j.id) throw new ErreurJeu("pas_ton_tour", "Ce n’est pas ton tour.");
  if (!ouverte) throw new ErreurJeu("hors_phase", "Il n’y a rien à choisir en ce moment.");
}

// ---------- Blink ----------

export function proposerBlink(p: Partie, j: JoueurEtat): void {
  entrerEtape(p, "blink");
  p.s.blinkPropose = { joueurId: j.id, prix: prixBlinkJoueur(p, j) };
  attendreDecision(p);
}

export function repondreBlink(p: Partie, j: JoueurEtat, acheter: boolean): void {
  exigerQuestion(p, j, !!p.s.blinkPropose);
  if (acheter && !peutAcheterBlink(p, j)) throw new ErreurJeu("achat_refuse", "Tu n’as plus de quoi acheter le Blink."); // correction du dépannage
  if (acheter) prendreBlink(p);
  else laisserBlink(p);
}

export function actionBlink(p: Partie, j: JoueurEtat): ActionAttendue | null {
  const prix = p.s.blinkPropose?.prix;
  return prix === undefined ? null : { type: "blink", prix, pieces: j.pieces, reste: j.pieces - prix };
}

// ---------- Halte ----------

/** Le lieu où ce joueur peut faire quelque chose sur cette case et qu’il n’a pas encore vu ce tour-ci, ou null. */
export function lieuDeHalte(p: Partie, j: JoueurEtat, caseId: IdCase): LieuHalte | null {
  if (halteStation(p, j, caseId)) return "boutique";
  return halteAttraction(p, j, caseId) ? (attractionAVisiter(p, j, caseId)?.id ?? null) : null;
}

export function proposerHalte(p: Partie, j: JoueurEtat, lieu: LieuHalte): void {
  entrerEtape(p, "halte");
  const nom = lieu === "boutique" ? "La boutique" : (attractionAVisiter(p, j, j.position ?? "")?.nom ?? "");
  p.s.halte = { joueurId: j.id, lieu, nom, caseId: j.position ?? "" };
  attendreDecision(p);
}

export function repondreHalte(p: Partie, j: JoueurEtat, entrer: boolean): void {
  const halte = p.s.halte;
  exigerQuestion(p, j, !!halte);
  if (!halte) return;
  if (entrer) return entrerLieu(p, j);
  // Vu pour ce tour : la question ne se repose pas, ni ici ni devant une autre Station (elles vendent toutes la même chose).
  if (halte.lieu === "boutique") j.tour.presentStation = true;
  else j.tour.attractions.push(halte.lieu);
  p.signaler();
  reprendreCourse(p);
}

function descriptionHalte(p: Partie, { lieu }: HalteEtat): string {
  if (lieu === "boutique") return "Des objets contre des pièces.";
  return NOTIONS[lieu === "serre" ? notionDeLaSerre(p) : lieu]?.texte ?? "";
}

export function actionHalte(p: Partie): ActionAttendue | null {
  const halte = p.s.halte;
  if (!halte) return null;
  return { type: "halte", lieu: halte.lieu, nom: halte.nom, description: descriptionHalte(p, halte), enPassant: (p.s.pasRestants ?? 0) > 0 };
}
