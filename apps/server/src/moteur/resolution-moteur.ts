// Résolution des cases et récap express (étape 7) : pièges, effets de case dans l’ordre de priorité,
// ouverture de la Station, déplacements forcés, réapparition du Blink.
import { REGISTRE_CASES } from "../cases/index.js";
import { replacerBlink } from "./blink-moteur.js";
import type { Partie } from "./partie.js";
import { ouvrirFenetreStation } from "./station-moteur.js";

export function resoudreCases(p: Partie): void {
  const s = p.s;
  p.deplacementsForces = [];
  p.echangesDifferes = [];

  // 1. Pièges posés qui touchent un pion arrêté dessus (le poseur excepté).
  for (const j of p.joueursEnPriorite()) {
    if (!j.position || !j.tour.adeplace) continue;
    const i = s.pieges.findIndex((t) => t.caseId === j.position && t.poseurId !== j.id);
    if (i < 0) continue;
    s.pieges.splice(i, 1);
    const perte = p.reglages.objets["peau_de_banane"]?.perte ?? 5;
    p.api.perdrePieces(j.id, perte, "peau de banane");
    p.api.message(`${j.pseudo} glisse sur une peau de banane.`);
  }

  // 2. Effets de case, joueur par joueur dans l’ordre de priorité. L’effet bleu est suspendu sur la case du Blink.
  for (const j of p.joueursEnPriorite()) {
    if (!j.position || !j.tour.adeplace) continue;
    const type = j.position === s.caseBlink ? "blink" : p.graphe.type(j.position);
    const module = REGISTRE_CASES.get(type);
    module?.resoudre({ api: p.api, joueur: j, caseId: j.position });
  }

  // 3. Fenêtre de la Station pour les pions arrêtés sur une case Boutique.
  if (s.station && s.station.presents.length > 0) ouvrirFenetreStation(p);

  // 4. Déplacements forcés : ils n’activent pas la case d’arrivée.
  for (const f of p.deplacementsForces) {
    const j = p.joueur(f.id);
    if (!j.position) continue;
    p.evenement({ type: "deplacement", joueurId: j.id, chemin: [j.position, f.vers] });
    j.position = f.vers;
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

  // 5. Réapparition du Blink si au moins un joueur l’a acheté ou si un Chaos l’a envolé.
  replacerBlink(p);
}
