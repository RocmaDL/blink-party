// Récompenses de mini-jeu : gains par rang, prime de rattrapage, objet gratuit du gagnant.
import type { IdJoueur, IdObjet } from "@blink/shared";
import { REGISTRE_OBJETS } from "../objets/index.js";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import { fanerPoussesDe } from "./pousses-moteur.js";
import { fenetreStationOuverte } from "./station-moteur.js";
import type { JoueurEtat } from "./types.js";

/** Gains de la ligne du tableau correspondant au nombre de joueurs (3 à 8). */
export function gainsPourNombre(p: Partie, n: number): number[] {
  const ligne = Math.min(8, Math.max(3, n));
  return p.reglages.gains_mini_jeu_par_rang[String(ligne)] ?? [];
}

export function entrerRecompenses(p: Partie): void {
  const mj = p.s.miniJeu;
  const participants = (mj?.participants ?? []).filter((id) => p.trouver(id));
  const n = participants.length;
  const gains = gainsPourNombre(p, n);
  let gagnant: IdJoueur | null = null;

  if (mj && !mj.annule && mj.classement) {
    mj.classement.forEach((id, i) => {
      const j = p.joueur(id);
      const gain = gains[Math.min(i, gains.length - 1)] ?? 0;
      p.api.gagnerPieces(id, gain, `mini-jeu, rang ${i + 1}`);
      j.stats.rangsMiniJeu.push(i + 1);
    });
    gagnant = mj.classement[0] ?? null;
    if (gagnant) p.joueur(gagnant).stats.victoiresMiniJeu += 1;
  } else if (n > 0) {
    // Mini-jeu annulé : tout le monde reçoit les pièces du rang ⌈N/2⌉, aucun objet.
    const gain = gains[Math.ceil(n / 2) - 1] ?? 0;
    for (const id of participants) p.api.gagnerPieces(id, gain, "mini-jeu annulé");
  }

  // Prime de rattrapage, plafonnée à 6 pièces de valeur par tour et par joueur.
  if (p.s.rattrapageActif) {
    const r = p.reglages.rattrapage;
    for (const id of participants.filter((x) => p.s.enRattrapage.includes(x))) {
      const j = p.joueur(id);
      const prime = Math.min(r.prime_mini_jeu, Math.max(0, r.plafond_pieces_par_tour - j.tour.valeurRattrapage));
      if (prime <= 0) continue;
      j.tour.valeurRattrapage += prime;
      p.api.gagnerPieces(id, prime, "prime de rattrapage");
      p.evenement({ type: "rattrapage", joueurId: id, description: `Prime de rattrapage : +${prime} pièces.` });
    }
  }

  p.s.recompenses = { gagnant: null, propositions: [], choixFait: false };
  if (gagnant && p.reglages.mini_jeu.objet_gratuit_gagnant && mj && !mj.annule) {
    const j = p.joueur(gagnant);
    const plein = j.inventaire.length >= p.reglages.inventaire_max;
    if (plein && (j.estBot || !j.connecte)) {
      // Un bot ou un absent ne peut pas choisir quoi jeter : consolation en pièces.
      p.api.gagnerPieces(gagnant, p.reglages.cases.cadeau_pieces_si_plein, "objet gratuit (inventaire plein)");
    } else {
      const possibles = p.reglages.objets_gratuits.filter((o) => p.reglages.objets[o]?.actif && REGISTRE_OBJETS.has(o as IdObjet)) as IdObjet[];
      const propositions = p.rng.melanger(possibles).slice(0, 3);
      p.s.recompenses = { gagnant, propositions, choixFait: false, ...(plein ? { inventairePlein: true } : {}) };
      // Un bot ou un absent prend la première proposition.
      if (j.estBot || !j.connecte) recevoirObjetGratuit(p, j, propositions[0] as IdObjet);
    }
  }
  p.minuterPhase(objetAChoisir(p) ? p.durees.objetGratuitMs : p.durees.recompensesMs, () => finRecompenses(p));
}

/** Le gagnant du mini-jeu qui n’a pas encore choisi son objet, ou null. */
export function objetAChoisir(p: Partie): IdJoueur | null {
  const r = p.s.recompenses;
  return p.s.phase === "recompenses" && r?.gagnant && !r.choixFait && r.propositions.length > 0 ? r.gagnant : null;
}

function recevoirObjetGratuit(p: Partie, j: JoueurEtat, objet: IdObjet): void {
  const r = p.s.recompenses;
  if (!r) return;
  j.inventaire.push(objet);
  r.choixFait = true;
  p.evenement({ type: "objet_gagne", joueurId: j.id, source: "mini_jeu" });
}

/** Retire un exemplaire de l’objet de l’inventaire ; lève ErreurJeu s’il n’y est pas. */
function retirerDeLInventaire(j: JoueurEtat, objet: IdObjet): void {
  const i = j.inventaire.indexOf(objet);
  if (i < 0) throw new ErreurJeu("objet_absent", "Tu n’as pas cet objet.");
  j.inventaire.splice(i, 1);
}

/** Jeter un objet : seulement quand cela ne peut pas servir à esquiver un effet (Station ouverte pour soi, objet gratuit en attente). */
export function jeterObjet(p: Partie, j: JoueurEtat, objet: IdObjet): void {
  const r = p.s.recompenses;
  const gratuitEnAttente = p.s.phase === "recompenses" && !!r && r.gagnant === j.id && !r.choixFait && r.propositions.length > 0;
  if (!gratuitEnAttente && !fenetreStationOuverte(p, j)) {
    throw new ErreurJeu("hors_phase", "Tu ne peux jeter un objet qu’à la Station ou en recevant un objet gratuit.");
  }
  retirerDeLInventaire(j, objet);
  p.evenement({ type: "message", texte: `${j.pseudo} jette un objet.` });
  p.signaler();
}

export function refuserObjetGratuit(p: Partie, j: JoueurEtat): void {
  const r = p.s.recompenses;
  if (p.s.phase !== "recompenses" || !r || r.gagnant !== j.id || r.propositions.length === 0) {
    throw new ErreurJeu("hors_phase", "Tu n’as pas d’objet gratuit à refuser.");
  }
  if (r.choixFait) throw new ErreurJeu("deja_choisi", "Tu as déjà choisi ton objet.");
  consolation(p, j);
  p.annulerMinuteurs();
  p.minuterPhase(2500, () => finRecompenses(p));
}

function consolation(p: Partie, j: JoueurEtat): void {
  const r = p.s.recompenses;
  if (!r) return;
  r.choixFait = true;
  p.api.gagnerPieces(j.id, p.reglages.cases.cadeau_pieces_si_plein, "objet gratuit refusé");
}

export function choisirObjetGratuit(p: Partie, j: JoueurEtat, objet: IdObjet, jeter?: IdObjet): void {
  const r = p.s.recompenses;
  if (p.s.phase !== "recompenses" || !r || r.gagnant !== j.id || r.propositions.length === 0) {
    throw new ErreurJeu("hors_phase", "Tu n’as pas d’objet gratuit à choisir.");
  }
  if (r.choixFait) throw new ErreurJeu("deja_choisi", "Tu as déjà choisi ton objet.");
  if (!r.propositions.includes(objet)) throw new ErreurJeu("objet_invalide", "Cet objet ne fait pas partie des propositions.");
  if (jeter !== undefined) retirerDeLInventaire(j, jeter);
  if (j.inventaire.length >= p.reglages.inventaire_max) {
    if (jeter !== undefined) j.inventaire.push(jeter); // rien n’a changé : on rend l’objet
    throw new ErreurJeu("inventaire_plein", "Ton inventaire est plein : jette un objet ou refuse.");
  }
  recevoirObjetGratuit(p, j, objet);
  // Choix fait : inutile d’attendre la fin du délai, on laisse seulement le temps de voir la récompense.
  p.annulerMinuteurs();
  p.minuterPhase(2500, () => finRecompenses(p));
}

/** Fin de la manche : objet gratuit par défaut, absences, protections, pièges, puis manche suivante ou fin de partie. */
export function finRecompenses(p: Partie): void {
  const r = p.s.recompenses;
  if (r?.gagnant && !r.choixFait && r.propositions[0]) {
    const j = p.joueur(r.gagnant);
    if (j.inventaire.length < p.reglages.inventaire_max) recevoirObjetGratuit(p, j, r.propositions[0]);
    else consolation(p, j); // inventaire resté plein : pas de réponse = consolation en pièces
  }
  finDeTour(p);
  if (p.s.tour >= p.s.toursTotal) p.aller("bonus_fin");
  else p.aller("annonce_tour");
}

function finDeTour(p: Partie): void {
  const s = p.s;
  for (const j of s.joueurs) {
    if (p.estActif(j)) j.stats.toursJoues += 1;
    j.immuniteVol = Math.max(0, j.immuniteVol - 1);
    if (j.estBot || j.retire) continue;
    // Absence : 2 tours « en veille », 4 tours retiré de la partie.
    j.toursAbsence = j.connecte ? 0 : j.toursAbsence + 1;
    if (j.toursAbsence >= 4 && p.estActif(j)) retirerJoueur(p, j);
  }
  s.pieges = s.pieges.filter((t) => t.jusquAuTour > s.tour);
  p.verifierCapitaine();
}

export function retirerJoueur(p: Partie, j: JoueurEtat): void {
  j.retire = true;
  j.ordreRetrait = p.s.joueurs.filter((x) => x.retire).length;
  j.position = null;
  fanerPoussesDe(p, j.id);
  p.evenement({ type: "message", texte: `${j.pseudo || "Un joueur"} est retiré de la partie après 4 tours d’absence.` });
}
