// Pilotage du mini-jeu : sélection, cycle de vie (intro, jeu, résultats), déconnexions, validation du résultat.
import type { IdJoueur } from "@blink/shared";
import { REGISTRE_MINI_JEUX } from "../mini-jeux/index.js";
import type { ContexteMiniJeu, JoueurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "../mini-jeux/contrat.js";
import { deriverGraine } from "./alea.js";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

const PLAFOND_MINI_JEU_MS = 240_000;

/** Mini-jeux jouables avec ces joueurs ; jamais le même deux fois de suite quand il y a le choix. */
export function selectionnerMiniJeu(p: Partie, nombreJoueurs: number): ModuleMiniJeu | null {
  const force = miniJeuForce();
  if (force) return force;
  const possibles = [...REGISTRE_MINI_JEUX.values()].filter(
    (m) => nombreJoueurs >= m.declaration.joueursMin && nombreJoueurs <= m.declaration.joueursMax && m.declaration.besoins.length === 0,
  );
  if (possibles.length === 0) return null;
  const dernier = p.s.historiqueMiniJeux[p.s.historiqueMiniJeux.length - 1];
  const autres = possibles.filter((m) => m.declaration.id !== dernier);
  return p.rng.choisir(autres.length > 0 ? autres : possibles);
}

/**
 * Mode test : `BLINK_MINI_JEU=<id>` saute le plateau et enchaîne ce mini-jeu à chaque tour.
 * shortcut: lu dans l’environnement du serveur, pas un réglage de partie ; à remplacer par un réglage du lobby si on le garde.
 */
export function miniJeuForce(): ModuleMiniJeu | null {
  const id = process.env["BLINK_MINI_JEU"];
  return id ? (REGISTRE_MINI_JEUX.get(id) ?? null) : null;
}

interface Verrou {
  enDemarrage: boolean;
  introDemandee: boolean;
  jeuDemande: boolean;
}

const verrous = new WeakMap<Partie, Verrou>();

function versJoueurMiniJeu(j: JoueurEtat): JoueurMiniJeu {
  return { id: j.id, pseudo: j.pseudo, avatar: j.astre, couleur: j.couleur, connecte: j.connecte || j.estBot };
}

export function entrerMiniJeu(p: Partie): void {
  const s = p.s;
  const joueurs = p.joueursEnPriorite();
  const module = selectionnerMiniJeu(p, joueurs.length);
  if (!module) {
    // Aucun mini-jeu jouable : le tour est traité comme annulé.
    s.miniJeu = { id: "aucun", numero: s.historiqueMiniJeux.length + 1, graine: 0, sousPhase: "resultats", participants: joueurs.map((j) => j.id), departs: [], classement: null, annule: true, faitsMarquants: [] };
    p.aller("recompenses");
    return;
  }
  const decl = module.declaration;
  const numero = s.historiqueMiniJeux.length + 1;
  const dejaJoue = s.historiqueMiniJeux.includes(decl.id);
  const graine = deriverGraine(s.graine, numero * 31 + s.tour);
  s.miniJeu = {
    id: decl.id,
    numero,
    graine,
    sousPhase: "intro",
    participants: joueurs.map((j) => j.id),
    departs: joueurs.filter((j) => !j.estBot && !j.connecte).map((j) => j.id),
    classement: null,
    annule: false,
    faitsMarquants: [],
  };
  s.historiqueMiniJeux.push(decl.id);
  s.sousPhase = "intro";
  const verrou: Verrou = { enDemarrage: false, introDemandee: false, jeuDemande: false };
  verrous.set(p, verrou);

  const contexte: ContexteMiniJeu = {
    joueurs: joueurs.map(versJoueurMiniJeu),
    classementActuel: p.classement().filter((j) => p.estActif(j)).map((j) => j.id),
    nombreJoueurs: joueurs.length,
    graine,
    reglages: { sonTele: true },
    langue: "fr",
    numeroTour: s.tour,
    toursTotal: s.toursTotal,
    dejaJoue,
    horloge: { maintenant: () => p.horloge.maintenant(), apres: (ms, rappel) => void p.planifier(ms, rappel) },
    tele: {
      afficher: (vue) => {
        const en = p.miniJeuEnCours;
        if (en) en.derniereVueTele = vue;
        p.ecouteur.vueMiniJeu?.({ tele: true }, decl.id, vue);
      },
    },
    telephone: (id) => ({
      afficher: (vue) => {
        const en = p.miniJeuEnCours;
        const nouvelle = !!en && JSON.stringify(en.dernieresVues.get(id)) !== JSON.stringify(vue);
        if (en) en.dernieresVues.set(id, vue);
        p.ecouteur.vueMiniJeu?.({ joueurId: id }, decl.id, vue);
        // Les bots rejouent à chaque nouvelle vue pendant la phase jeu.
        if (nouvelle && s.miniJeu?.sousPhase === "jeu") p.bots.planifierMiniJeu(id);
      },
    }),
    signaler: {
      introTerminee: () => {
        if (s.miniJeu?.sousPhase !== "intro") return;
        if (verrou.enDemarrage) verrou.introDemandee = true;
        else finIntro(p);
      },
      jeuTermine: () => {
        if (s.miniJeu?.sousPhase !== "jeu") return;
        if (verrou.enDemarrage) verrou.jeuDemande = true;
        else finJeu(p);
      },
    },
  };

  p.miniJeuEnCours = { module, instance: module.creer(contexte), derniereVueTele: null, dernieresVues: new Map() };
  const introMs = dejaJoue ? 5000 : p.durees.introMiniJeuMs;
  verrou.enDemarrage = true;
  try {
    p.miniJeuEnCours.instance.demarrerIntro();
  } catch (e) {
    erreurMiniJeu(p, e);
    return;
  }
  verrou.enDemarrage = false;
  if (verrou.introDemandee) {
    finIntro(p);
    return;
  }
  p.minuterPhase(introMs, () => finIntro(p));
}

function erreurMiniJeu(p: Partie, e: unknown): void {
  console.error("[mini-jeu] erreur :", e);
  const mj = p.s.miniJeu;
  if (mj) {
    mj.annule = true;
    mj.classement = null;
  }
  p.annulerMinuteurs();
  try {
    p.miniJeuEnCours?.instance.detruire();
  } catch {
    /* ignoré */
  }
  p.miniJeuEnCours = null;
  p.s.sousPhase = null;
  p.evenement({ type: "message", texte: "Le mini-jeu a rencontré un problème : le tour continue." });
  p.aller("recompenses");
}

function finIntro(p: Partie): void {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  const verrou = verrous.get(p);
  if (!mj || !en || !verrou || mj.sousPhase !== "intro") return;
  p.annulerMinuteurs();
  mj.sousPhase = "jeu";
  p.s.sousPhase = "jeu";
  const decl = en.module.declaration;
  const dejaJoue = p.s.historiqueMiniJeux.filter((id) => id === decl.id).length > 1;
  const introMs = dejaJoue ? 5000 : p.durees.introMiniJeuMs;
  const plafond = Math.min(decl.dureeMaxSecondes * 1000, PLAFOND_MINI_JEU_MS);
  const jeuMs = Math.max(5000, Math.min(decl.dureeJeuSecondes * 1000, plafond - introMs - p.durees.resultatsMiniJeuMs));
  verrou.enDemarrage = true;
  try {
    en.instance.demarrerJeu();
  } catch (e) {
    erreurMiniJeu(p, e);
    return;
  }
  verrou.enDemarrage = false;
  if (verrou.jeuDemande) {
    finJeu(p);
    return;
  }
  p.minuterPhase(jeuMs, () => finJeu(p));
}

/** Valide le classement rendu : complet, sans doublon, uniquement les participants. */
function classementValide(resultat: ResultatMiniJeu, participants: IdJoueur[]): boolean {
  const c = resultat.classement;
  if (!Array.isArray(c) || c.length !== participants.length) return false;
  return new Set(c).size === c.length && c.every((id) => participants.includes(id));
}

function finJeu(p: Partie): void {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  if (!mj || !en || mj.sousPhase !== "jeu") return;
  p.annulerMinuteurs();
  let resultat: ResultatMiniJeu | null = null;
  try {
    resultat = en.instance.terminer();
  } catch (e) {
    erreurMiniJeu(p, e);
    return;
  }
  if (!classementValide(resultat, mj.participants)) {
    console.error("[mini-jeu] classement invalide : tour annulé", resultat);
    erreurMiniJeu(p, new Error("Classement invalide"));
    return;
  }
  // Les joueurs partis (et non revenus) sont classés derniers : le premier parti est le dernier.
  const partis = mj.departs.filter((id) => mj.participants.includes(id));
  const devant = resultat.classement.filter((id) => !partis.includes(id));
  mj.classement = [...devant, ...[...partis].reverse()];
  mj.faitsMarquants = resultat.faitsMarquants ?? [];
  if (Array.isArray(resultat.partage)) mj.partage = resultat.partage.filter((id) => mj.participants.includes(id) && !partis.includes(id));
  mj.sousPhase = "resultats";
  p.s.sousPhase = "resultats";
  try {
    en.instance.demarrerResultats();
  } catch (e) {
    console.error("[mini-jeu] erreur à l’affichage des résultats :", e);
  }
  p.minuterPhase(p.durees.resultatsMiniJeuMs, () => finResultats(p));
}

function finResultats(p: Partie): void {
  const en = p.miniJeuEnCours;
  try {
    en?.instance.detruire();
  } catch {
    /* ignoré */
  }
  p.miniJeuEnCours = null;
  p.s.sousPhase = null;
  p.aller("recompenses");
}

export function messageMiniJeu(p: Partie, j: JoueurEtat, message: unknown): void {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  if (p.s.phase !== "mini_jeu" || !mj || !en) throw new ErreurJeu("hors_phase", "Aucun mini-jeu n’est en cours.");
  if (!mj.participants.includes(j.id)) throw new ErreurJeu("spectateur", "Tu regardes ce mini-jeu : tu joueras au prochain.");
  if (mj.departs.includes(j.id) && !en.module.declaration.retourAutorise) {
    throw new ErreurJeu("hors_jeu", "Tu as quitté ce mini-jeu.");
  }
  let reponse: void | string;
  try {
    reponse = en.instance.recevoir(j.id, message);
  } catch (e) {
    console.error("[mini-jeu] erreur dans recevoir :", e);
    throw new ErreurJeu("mini_jeu", "Ta réponse n’a pas pu être prise en compte.");
  }
  if (typeof reponse === "string") throw new ErreurJeu("mini_jeu", reponse);
  p.signaler();
}

/** Dernière vue connue, pour un client qui arrive ou revient en cours de mini-jeu. */
export function vueMiniJeuCourante(p: Partie, cible: { tele: true } | { joueurId: IdJoueur }): { miniJeuId: string; vue: unknown } | null {
  const en = p.miniJeuEnCours;
  const mj = p.s.miniJeu;
  if (!en || !mj) return null;
  const vue = "tele" in cible ? en.derniereVueTele : en.dernieresVues.get(cible.joueurId);
  return vue === null || vue === undefined ? null : { miniJeuId: mj.id, vue };
}
