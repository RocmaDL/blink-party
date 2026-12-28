// Résolution de la case d’arrivée du joueur actif (étape « case ») : piège posé, effet de case, déplacements forcés
// demandés par l’effet, réapparition du Blink s’il s’est envolé.
import { REGISTRE_CASES } from "../cases/index.js";
import { replacerBlink } from "./blink-moteur.js";
import { caseRougeEnTreve, primeFloraison } from "./evenements-effets.js";
import { typeCase } from "./evolution-moteur.js";
import { presenterNotion } from "./notions.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

export function resoudreCaseJoueur(p: Partie, j: JoueurEtat): void {
  const s = p.s;
  p.deplacementsForces = [];
  p.echangesDifferes = [];

  if (j.position && j.tour.adeplace) {
    // 1. Piège posé qui touche un pion arrêté dessus (le poseur excepté).
    const i = s.pieges.findIndex((t) => t.caseId === j.position && t.poseurId !== j.id);
    if (i >= 0) {
      s.pieges.splice(i, 1);
      const perte = p.reglages.objets["peau_de_banane"]?.perte ?? 5;
      p.api.perdrePieces(j.id, perte, "peau de banane");
      p.api.message(`${j.pseudo} glisse sur une peau de banane.`);
    }

    // 2. Effet de case. L’effet bleu est suspendu sur la case du Blink ; la Station a déjà été jouée à son étape.
    const type = j.tour.arriveSurBlink ? "blink" : typeCase(p, j.position);
    if (type === "chaos") presenterNotion(p, "chaos"); // avant la scène du Chaos
    const treve = type === "rouge" && caseRougeEnTreve(p, j); // événement « Jour de trêve »
    if (type !== "boutique" && !treve) REGISTRE_CASES.get(type)?.resoudre({ api: p.api, joueur: j, caseId: j.position });
    primeFloraison(p, j); // événement « Floraison » : toute case du quartier fleuri
  }

  // 3. Déplacements forcés : ils n’activent pas la case d’arrivée, et n’engagent pas de duel.
  if (p.deplacementsForces.some((f) => f.id === j.id) || p.echangesDifferes.some((e) => e.a === j.id || e.b === j.id)) j.tour.deplaceForce = true;
  for (const f of p.deplacementsForces) {
    const x = p.joueur(f.id);
    if (!x.position) continue;
    p.evenement({ type: "deplacement", joueurId: x.id, chemin: [x.position, f.vers] });
    x.position = f.vers;
  }
  for (const e of p.echangesDifferes) {
    const a = p.joueur(e.a);
    const b = p.joueur(e.b);
    if (!a.position || !b.position) continue;
    p.evenement({ type: "deplacement", joueurId: a.id, chemin: [a.position, b.position] });
    p.evenement({ type: "deplacement", joueurId: b.id, chemin: [b.position, a.position] });
    [a.position, b.position] = [b.position, a.position];
  }
  p.deplacementsForces = [];
  p.echangesDifferes = [];

  // 4. Réapparition du Blink si un Chaos l’a envolé (l’achat, lui, le déplace tout de suite).
  if (s.blinkEnvole) replacerBlink(p);
}
