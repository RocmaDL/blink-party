// Ordre de passage : au début de la partie, chaque joueur frappe un dé sur son téléphone. Le plus haut jouera en
// premier ; en cas d’égalité, les ex æquo relancent entre eux. L’ordre est fixé pour toute la partie (un arrivant en
// retard passe à la fin).
import { dureeMs, type IdJoueur } from "@blink/shared";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import { attendreTele } from "./synchro-tele.js";
import type { JoueurEtat } from "./types.js";

/** Garde-fou : après autant de relances sans départage, l’ordre d’arrivée tranche. */
const RELANCES_MAX = 20;

export function entrerOrdrePassage(p: Partie): void {
  const s = p.s;
  s.ordre = [];
  s.tour = 0;
  s.indexJoueurActif = -1;
  s.joueurActifId = null;
  s.etape = null;
  s.pasRestants = null;
  const ids = p.actifs().map((j) => j.id);
  s.ordreJets = Object.fromEntries(ids.map((id) => [id, [] as number[]]));
  s.ordreAttendus = [...ids];
  planifierOrdre(p);
}

/** (Re)programme les délais du tour de dé en cours : absents, inactifs, bots. À appeler hors attente de la télé. */
export function planifierOrdre(p: Partie): void {
  if (p.s.phase !== "ordre_passage" || p.attenteTele || p.s.ordreAttendus.length === 0) return;
  p.annulerMinuteurs();
  p.minuterPhase(dureeMs("choix_max"), () => lancerPourTous(p, () => true));
  if (p.s.ordreAttendus.some((id) => estAbsent(p.joueur(id)))) {
    p.planifier(dureeMs("auto_absent"), () => lancerPourTous(p, estAbsent));
  }
  p.bots.planifierEtape();
}

function estAbsent(j: JoueurEtat): boolean {
  return !j.estBot && !j.connecte;
}

function lancerPourTous(p: Partie, filtre: (j: JoueurEtat) => boolean): void {
  for (const id of [...p.s.ordreAttendus]) {
    const j = p.joueur(id);
    if (filtre(j)) lancerDeOrdre(p, j);
  }
}

export function lancerDeOrdre(p: Partie, j: JoueurEtat): void {
  const s = p.s;
  if (s.phase !== "ordre_passage") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de lancer le dé d’ordre.");
  if (!s.ordreAttendus.includes(j.id)) throw new ErreurJeu("de_deja_lance", "Tu as déjà lancé ton dé.");
  s.ordreJets[j.id] = [...(s.ordreJets[j.id] ?? []), p.rng.entier(1, p.reglages.des.faces)];
  s.ordreAttendus = s.ordreAttendus.filter((id) => id !== j.id);
  p.signaler();
  if (s.ordreAttendus.length === 0) resoudreOrdre(p);
}

/**
 * Durée prévue de la révélation du dé d’ordre pour N joueurs (millisecondes). Ordre définitif : le dé, une valeur par
 * joueur (`ordre_par_joueur` chacune), puis la liste « 1. Léa, 2. Tom… » (`ordre_liste`). Égalité (`ordre: []`) : le dé,
 * les valeurs, puis l’annonce des ex æquo (`annonce_joueur`). À 8 joueurs : 1,5 + 5,6 + 3 = 10,1 s (< 12 s).
 */
export function dureeRevelationOrdreMs(nbJoueurs: number, egalite: boolean): number {
  const valeurs = nbJoueurs * dureeMs("ordre_par_joueur");
  return dureeMs("de") + valeurs + (egalite ? dureeMs("annonce_joueur") : dureeMs("ordre_liste"));
}

function dernierJet(p: Partie, id: IdJoueur): number {
  const jets = p.s.ordreJets[id] ?? [];
  return jets[jets.length - 1] ?? 0;
}

function comparer(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (b[i] ?? 0) - (a[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

function resoudreOrdre(p: Partie): void {
  const s = p.s;
  p.annulerMinuteurs();
  const ids = Object.keys(s.ordreJets);
  const valeurs = Object.fromEntries(ids.map((id) => [id, dernierJet(p, id)]));
  const groupes = new Map<string, IdJoueur[]>();
  for (const id of ids) {
    const cle = (s.ordreJets[id] ?? []).join(",");
    groupes.set(cle, [...(groupes.get(cle) ?? []), id]);
  }
  const egalites = [...groupes.values()].filter((g) => g.length > 1).flat();
  const tours = Math.max(...ids.map((id) => (s.ordreJets[id] ?? []).length));

  if (egalites.length > 0 && tours < RELANCES_MAX) {
    const evt = p.evenement({ type: "ordre_passage", valeurs, ordre: [] });
    attendreTele(p, [evt], dureeRevelationOrdreMs(ids.length, true), () => {
      s.ordreAttendus = egalites;
      p.signaler();
      planifierOrdre(p);
    });
    return;
  }
  // Ordre définitif (les égalités persistantes après 20 relances sont tranchées par l’ordre d’arrivée).
  const arrivee = new Map(p.s.joueurs.map((j) => [j.id, j.arriveeSeq]));
  s.ordre = [...ids].sort((a, b) => comparer(s.ordreJets[a] ?? [], s.ordreJets[b] ?? []) || (arrivee.get(a) ?? 0) - (arrivee.get(b) ?? 0));
  // La liste montre le premier dé de chacun : avec le dé de départage, un joueur qui a fait 5 suivrait un joueur « à 2 ».
  const premiers = Object.fromEntries(ids.map((id) => [id, s.ordreJets[id]?.[0] ?? 0]));
  const evt = p.evenement({ type: "ordre_passage", valeurs: premiers, ordre: [...s.ordre] });
  attendreTele(p, [evt], dureeRevelationOrdreMs(ids.length, false), () => p.aller("annonce_tour"));
}
