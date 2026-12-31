// Le duel de dés (étape « duel ») : un pion qui finit son lancer sur une case occupée défie l’occupant, après l’effet de la
// case. Les deux lancent un dé sur leur téléphone ; le plus petit verse la mise, ou ce qu’il a. Égalité : rien.
//   duel annoncé (`duel_annonce`) → les deux dés, dans n’importe quel ordre, sans délai → résultat (`duel_des`) → fin.
// L’étape attend deux joueurs, pas seulement le joueur actif (attente-moteur.ts).
import { dureeMs, palierDuels, type ActionAttendue, type DuelPublic, type IdJoueur } from "@blink/shared";
import { attendreDecision } from "./attente-moteur.js";
import { facteurDuSoir } from "./crepuscule-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { estOuverte } from "./evolution-moteur.js";
import { presenterNotion } from "./notions.js";
import type { Partie } from "./partie.js";
import { attendreTele } from "./synchro-tele.js";
import { avancerEtape, entrerEtape } from "./tour-joueur.js";
import type { JoueurEtat } from "./types.js";

export function miseDuDuel(p: Partie): number {
  return p.reglages.attractions.duel.mise * facteurDuSoir(p);
}

/** L’occupant défié par ce joueur qui vient de finir son lancer : le plus riche (à égalité, le mieux classé), ou null. */
export function adversaireDuel(p: Partie, j: JoueurEtat): JoueurEtat | null {
  if (!p.reglages.attractions.actif || !estOuverte(p, palierDuels(p.graphe.plateau)) || !j.tour.adeplace || j.tour.deplaceForce) return null;
  if (!j.position || p.graphe.type(j.position) === "depart") return null;
  const occupants = p.classement().filter((x) => x.id !== j.id && p.estActif(x) && x.position === j.position && !p.estVeille(x));
  const riche = occupants.sort((a, b) => b.pieces - a.pieces)[0];
  return riche && riche.pieces + j.pieces > 0 ? riche : null;
}

export function entrerDuel(p: Partie, j: JoueurEtat, adversaire: JoueurEtat): void {
  entrerEtape(p, "duel");
  const mise = miseDuDuel(p);
  p.s.duel = { attaquantId: j.id, defenseurId: adversaire.id, mise, ouvert: false, valeurs: {} };
  const evt = p.evenement({ type: "duel", attaquantId: j.id, defenseurId: adversaire.id, caseId: j.position ?? "", mise });
  presenterNotion(p, "duel");
  attendreTele(p, [evt], dureeMs("duel_annonce"), () => ouvrirDuel(p));
}

function ouvrirDuel(p: Partie): void {
  if (!p.s.duel) return;
  p.s.duel.ouvert = true;
  attendreDecision(p);
}

/** Ceux qui doivent encore lancer leur dé. */
export function attendusDuel(p: Partie): JoueurEtat[] {
  const d = p.s.duel;
  if (!d?.ouvert) return [];
  return [d.attaquantId, d.defenseurId].filter((id) => d.valeurs[id] === undefined).map((id) => p.joueur(id));
}

export function participeAuDuel(p: Partie, joueurId: IdJoueur): boolean {
  const d = p.s.duel;
  return !!d && p.s.phase === "tour_joueur" && p.s.etape === "duel" && (d.attaquantId === joueurId || d.defenseurId === joueurId);
}

export function lancerDeDuel(p: Partie, j: JoueurEtat): void {
  const d = p.s.duel;
  if (!d || !participeAuDuel(p, j.id)) throw new ErreurJeu("pas_ton_tour", "Ce n’est pas ton duel.");
  if (d.valeurs[j.id] !== undefined) throw new ErreurJeu("de_deja_lance", "Tu as déjà lancé ton dé.");
  if (!d.ouvert) throw new ErreurJeu("hors_phase", "Ce n’est pas encore le moment de lancer le dé.");
  d.valeurs[j.id] = p.rng.entier(1, p.reglages.des.faces);
  p.signaler();
  if (attendusDuel(p).length === 0) resoudreDuel(p);
}

function resoudreDuel(p: Partie): void {
  const d = p.s.duel;
  if (!d) return;
  p.annulerMinuteurs();
  d.ouvert = false;
  const a = d.valeurs[d.attaquantId] ?? 0;
  const b = d.valeurs[d.defenseurId] ?? 0;
  const gagnantId = a === b ? null : a > b ? d.attaquantId : d.defenseurId;
  const perdantId = gagnantId === d.attaquantId ? d.defenseurId : d.attaquantId;
  const montant = gagnantId === null ? 0 : Math.min(d.mise, p.joueur(perdantId).pieces);
  const avant = p.s.compteurEvenements;
  p.evenement({ type: "duel_resultat", attaquantId: d.attaquantId, defenseurId: d.defenseurId, valeurs: { ...d.valeurs }, gagnantId, montant });
  if (gagnantId !== null) p.api.transfererPieces(perdantId, gagnantId, montant, "Duel");
  attendreTele(p, p.idsDepuis(avant), dureeMs("duel_des"), () => avancerEtape(p));
}

/** Le téléphone des deux joueurs, une fois le duel annoncé à la télé ; l’action reste jusqu’à la fin de l’étape. */
export function actionDuel(p: Partie, j: JoueurEtat): ActionAttendue | null {
  const d = p.s.duel;
  const deJaLance = d?.valeurs[j.id] !== undefined;
  if (!d || (!d.ouvert && !deJaLance)) return null;
  return { type: "duel", adversaireId: d.attaquantId === j.id ? d.defenseurId : d.attaquantId, mise: d.mise, deJaLance };
}

export function duelPublic(p: Partie): DuelPublic | null {
  const d = p.s.duel;
  if (!d || p.s.phase !== "tour_joueur" || p.s.etape !== "duel") return null;
  return { attaquantId: d.attaquantId, defenseurId: d.defenseurId, mise: d.mise, valeurs: { ...d.valeurs }, finA: null };
}
