// Paris d’avance et combinés sur les prochains dés des autres (docs/superpowers/specs/2026-12-28-retours-soiree.md, §11). La mise
// part tout de suite ; un ticket se règle quand le dé s’arrête à la télé, avec les paris du moment (paris-moteur.ts). Un dé
// connu d’avance ou qui n’a pas lieu annule sa sélection : le reste du ticket continue, et sans plus rien il est rendu.
import {
  MISE_COMBINE_MAX,
  SELECTIONS_MAX,
  TICKETS_MAX,
  gainTicket,
  pariGagnant,
  type DeAVenir,
  type IdJoueur,
  type ParisAvancePrive,
  type SelectionPari,
} from "@blink/shared";
import { verserSansScene } from "./citerne-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { deCommun, evenementActif } from "./evenements-effets.js";
import { estOuverte } from "./evolution-moteur.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat, ParisAvanceEtat, TicketEtat } from "./types.js";

/** Tickets réglés que le téléphone montre encore. */
const DERNIERS_MAX = 4;

const memeDe = (a: DeAVenir, b: DeAVenir): boolean => a.tour === b.tour && a.joueurId === b.joueurId;
const enAttente = (s: TicketEtat["selections"][number]): boolean => s.etat === "attente";

/** Les paris existent-ils déjà dans cette partie (palier `paris`) ? */
export function parisOuverts(p: Partie): boolean {
  return p.reglages.paris.actif && estOuverte(p, "paris");
}

function tickets(p: Partie): TicketEtat[] {
  return p.s.parisAvance?.tickets ?? [];
}

/** Le dé du joueur actif n’est pas encore frappé. Celui d’un tour de plus (Chaos) ne compte pas : son dé de cette manche est déjà tombé. */
function deActifOuvert(p: Partie): boolean {
  const { etape, joueurActifId } = p.s;
  const j = joueurActifId ? p.trouver(joueurActifId) : undefined;
  return !!j && (etape === "annonce" || etape === "choix") && j.tour.de === null && !j.tour.lancerDemande && !j.tour.saute && !j.chaos?.rejoue;
}

/**
 * Les dés pas encore partis, dans l’ordre de passage : cette manche, puis la suivante, jamais après le dernier tour. Sans les
 * dés dont on connaît la valeur (« Un dé pour tous », Dé choisi déjà joué), ni le prochain d’un joueur en prison.
 */
export function desAVenir(p: Partie): DeAVenir[] {
  const s = p.s;
  const des: DeAVenir[] = [];
  const prisonniers = new Set(s.joueurs.filter((j) => j.chaos?.prison).map((j) => j.id));
  const commun = evenementActif(p, "un_de_pour_tous");
  const ajouter = (tour: number, ordre: readonly IdJoueur[]): void => {
    if (tour > s.toursTotal) return;
    for (const joueurId of ordre) {
      const j = p.trouver(joueurId);
      if (!j || j.retire || j.premierTourJeu > tour || prisonniers.delete(joueurId)) continue;
      const choisi = tour === s.tour && joueurId === s.joueurActifId && j.tour.modif.deChoisi !== null;
      if (!choisi && !(commun && tour <= commun.tourFin)) des.push({ tour, joueurId });
    }
  };
  if (s.phase === "annonce_tour" || s.phase === "tour_joueur") {
    ajouter(s.tour, s.ordre.slice(s.joueurActifId && deActifOuvert(p) ? Math.max(0, s.indexJoueurActif) : s.indexJoueurActif + 1));
  }
  if (s.phase !== "bonus_fin" && s.phase !== "podium") ajouter(s.tour + 1, s.ordre);
  return des;
}

/** Le dé d’une sélection est frappé, ou roule encore à la télé. */
function deParti(p: Partie, de: DeAVenir): boolean {
  return de.tour === p.s.tour && de.joueurId === p.s.joueurActifId && !deActifOuvert(p);
}

function annulable(p: Partie, t: TicketEtat): boolean {
  return t.selections.every((x) => x.etat === "annule" || (enAttente(x) && !deParti(p, x)));
}

/** Gain net si tout ce qui compte encore tombe juste : la cote suit les sélections annulées. */
function gain(t: TicketEtat): number {
  return gainTicket(t.selections.filter((x) => x.etat !== "annule"), t.mise);
}

/** Le téléphone de ce joueur a-t-il l’onglet « Paris » en ce moment ? */
function ongletOuvert(p: Partie, j: JoueurEtat): boolean {
  const { phase, joueurActifId } = p.s;
  return (phase === "annonce_tour" || (phase === "tour_joueur" && joueurActifId !== j.id)) && !j.estBot && p.estActif(j) && parisOuverts(p);
}

function exigerOnglet(p: Partie, j: JoueurEtat): void {
  if (p.s.phase === "tour_joueur" && p.s.joueurActifId === j.id) throw new ErreurJeu("hors_phase", "On ne parie pas pendant son propre tour.");
  if (!ongletOuvert(p, j)) throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de parier.");
}

/** Le dé roule encore à la télé : la mise du moment est déjà jouée, elle ne se rejoue pas sur un autre dé. */
function engagees(p: Partie, j: JoueurEtat): number {
  const { paris } = p.s;
  const mise = paris?.mises[j.id];
  return !paris?.ferme || paris.resultats || paris.rendu || !mise || mise.offert ? 0 : mise.mise;
}

export function parierAvance(p: Partie, j: JoueurEtat, selections: readonly SelectionPari[], mise: number): void {
  exigerOnglet(p, j);
  if (selections.length < 1 || selections.length > SELECTIONS_MAX) throw new ErreurJeu("message_invalide", `Un ticket compte de 1 à ${SELECTIONS_MAX} paris.`);
  const des = desAVenir(p);
  selections.forEach((x, i) => {
    if (x.choix === "sur") throw new ErreurJeu("message_invalide", "Ce pari ne se joue pas d’avance.");
    if (x.joueurId === j.id) throw new ErreurJeu("message_invalide", "On ne parie pas sur son propre dé.");
    if (!des.some((d) => memeDe(d, x))) throw new ErreurJeu("hors_phase", "Trop tard pour ce dé, ou trop tôt.");
    if (selections.slice(0, i).some((y) => memeDe(x, y))) throw new ErreurJeu("message_invalide", "Un seul pari par dé dans un ticket.");
  });
  if (!Number.isInteger(mise) || mise < 1) throw new ErreurJeu("message_invalide", "Mise au moins 1\u00a0pièce.");
  if (mise > j.pieces - engagees(p, j)) throw new ErreurJeu("pas_assez_de_pieces", "Tu n’as pas assez de pièces.");
  if (selections.length > 1 && mise > MISE_COMBINE_MAX) throw new ErreurJeu("message_invalide", `Un combiné se joue à ${MISE_COMBINE_MAX}\u00a0pièces au plus.`);
  if (tickets(p).filter((t) => t.joueurId === j.id).length >= TICKETS_MAX) throw new ErreurJeu("message_invalide", `Tu as déjà ${TICKETS_MAX}\u00a0tickets en cours.`);
  const etat: ParisAvanceEtat = (p.s.parisAvance ??= { compteur: 0, tickets: [], derniers: {} });
  etat.compteur += 1;
  j.pieces -= mise;
  etat.tickets.push({
    id: `ticket-${etat.compteur}`,
    joueurId: j.id,
    mise,
    selections: selections.map(({ tour, joueurId, choix }) => ({ tour, joueurId, choix, etat: "attente" })),
  });
  p.signaler();
}

export function annulerPariAvance(p: Partie, j: JoueurEtat, id: string): void {
  exigerOnglet(p, j);
  const t = tickets(p).find((x) => x.id === id && x.joueurId === j.id);
  if (!t) throw new ErreurJeu("message_invalide", "Ce pari est déjà réglé.");
  if (!annulable(p, t)) throw new ErreurJeu("hors_phase", "Trop tard, un dé de ce pari est parti.");
  p.s.parisAvance!.tickets = tickets(p).filter((x) => x !== t);
  j.pieces += t.mise;
  p.signaler();
}

/** Un ticket simple sur le dé du joueur actif vaut réponse : le dé n’attend plus ce parieur. */
export function aDejaParieDAvance(p: Partie, j: JoueurEtat): boolean {
  const { tour, joueurActifId } = p.s;
  return tickets(p).some((t) => t.joueurId === j.id && t.selections.length === 1 && t.selections.some((x) => enAttente(x) && x.tour === tour && x.joueurId === joueurActifId));
}

/** Le dé du joueur actif s’est arrêté à la télé : ses sélections tombent justes, fausses ou annulées. */
export function reglerParisAvance(p: Partie): void {
  const j = p.s.joueurActifId ? p.trouver(p.s.joueurActifId) : undefined;
  const face = j?.tour.valeursDe[0];
  if (!j || face === undefined) return;
  const connu = j.tour.modif.deChoisi !== null || deCommun(p) !== null;
  for (const x of tickets(p).flatMap((t) => t.selections)) {
    if (!enAttente(x) || x.tour !== p.s.tour || x.joueurId !== j.id) continue;
    x.etat = connu ? "annule" : pariGagnant(x.choix, face) ? "juste" : "faux";
  }
  conclure(p);
}

/**
 * Au début de chaque tour de joueur, puis en quittant le parcours : les dés qui n’auront pas lieu (prison, joueur parti, tour
 * abandonné, fin de partie, dé connu d’avance) annulent leurs sélections. `desAVenir` dit lesquels restent.
 */
export function purgerParisAvance(p: Partie): void {
  if (!p.s.parisAvance) return;
  const des = desAVenir(p);
  for (const x of tickets(p).flatMap((t) => t.selections)) if (enAttente(x) && !des.some((d) => memeDe(d, x))) x.etat = "annule";
  conclure(p);
}

/** Paie, perd ou rend les tickets décidés. Un ticket tombe à la première erreur ; il gagne quand plus rien n’est en attente. */
function conclure(p: Partie): void {
  const etat = p.s.parisAvance;
  if (!etat) return;
  let perdu = 0;
  const restants: TicketEtat[] = [];
  for (const t of etat.tickets) {
    const j = p.trouver(t.joueurId);
    if (!j || j.retire || (j.estBot && !j.confie)) {
      perdu += t.mise; // il a quitté la partie : son ticket disparaît
      continue;
    }
    const faux = t.selections.some((x) => x.etat === "faux");
    if (!faux && t.selections.some(enAttente)) {
      restants.push(t);
      continue;
    }
    const rendu = !faux && t.selections.every((x) => x.etat === "annule");
    const gagne = !faux && !rendu;
    const delta = faux ? -t.mise : rendu ? 0 : gain(t);
    if (faux) perdu += t.mise;
    else j.pieces += t.mise + delta;
    const combine = t.selections.length > 1;
    const resultat = { gagne, ...(rendu ? { rendu: true as const } : {}), delta, combine };
    etat.derniers[j.id] = [{ id: t.id, ...resultat }, ...(etat.derniers[j.id] ?? [])].slice(0, DERNIERS_MAX);
    p.evenement({ type: "pari_avance", joueurId: j.id, ...resultat, pieces: j.pieces });
  }
  if (restants.length === etat.tickets.length) return;
  etat.tickets = restants;
  verserSansScene(p, perdu);
  p.signaler();
}

/** Début de partie : ni ticket, ni série de la partie d’avant. */
export function oublierParis(p: Partie): void {
  p.s.parisAvance = null;
  for (const j of p.s.joueurs) delete j.serieParis;
}

/** `EtatPrive.parisAvance` : pendant le parcours, sauf à son propre tour. */
export function parisAvancePrive(p: Partie, j: JoueurEtat): ParisAvancePrive | null {
  if (!ongletOuvert(p, j)) return null;
  const engage = engagees(p, j);
  return {
    ...(engage > 0 ? { engage } : {}),
    des: desAVenir(p).filter((d) => d.joueurId !== j.id),
    tickets: tickets(p)
      .filter((t) => t.joueurId === j.id)
      .map((t) => ({ id: t.id, mise: t.mise, gain: gain(t), selections: t.selections.map((x) => ({ ...x })), annulable: annulable(p, t) })),
    derniers: p.s.parisAvance?.derniers[j.id] ?? [],
  };
}
