// Pilotage du mini-jeu : sélection, cycle de vie (intro, jeu, résultats), déconnexions, validation du résultat.
import type { IdJoueur } from "@blink/shared";
import { REGISTRE_MINI_JEUX } from "../mini-jeux/index.js";
import type { ContexteMiniJeu, JoueurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "../mini-jeux/contrat.js";
import { classerParScores, tirageAuSort } from "../mini-jeux/classement.js";
import { tailleJson, validerSchema, type Schema } from "../mini-jeux/schema.js";
import { besoinsCouverts, CAPACITES_HOTE, DEBIT_MAX_MESSAGES_PAR_SECONDE, dureeJeuMs, dureeMinimaleMs, finTropTot, MESSAGE_MAX_OCTETS, VUE_MAX_OCTETS } from "../mini-jeux/verification.js";
import { Alea, deriverGraine } from "./alea.js";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

const avertis = new Set<string>();
function avertirUneFois(cle: string, texte: string): void {
  if (avertis.has(cle)) return;
  avertis.add(cle);
  console.warn(texte);
}

/**
 * Mini-jeux jouables avec ces joueurs : nombre de joueurs dans [min, max] et `besoins` couverts par l’hôte
 * (`CAPACITES_HOTE`, moins `audioTele` quand le Capitaine a coupé le son de la télé) ; jamais le même deux fois de
 * suite quand il y a le choix.
 * Développement : la variable d’environnement `BLINK_MINI_JEU=<id>` force ce mini-jeu (ignorée avec un avertissement
 * si l’id est inconnu, ou si le nombre de joueurs sort de ses bornes).
 */
export function selectionnerMiniJeu(p: Partie, nombreJoueurs: number): ModuleMiniJeu | null {
  const force = process.env["BLINK_MINI_JEU"]?.trim();
  if (force) {
    const m = REGISTRE_MINI_JEUX.get(force);
    if (!m) {
      avertirUneFois(`inconnu:${force}`, `[mini-jeu] BLINK_MINI_JEU=${force} : identifiant inconnu, sélection normale (connus : ${[...REGISTRE_MINI_JEUX.keys()].join(", ")}).`);
    } else if (nombreJoueurs < m.declaration.joueursMin || nombreJoueurs > m.declaration.joueursMax) {
      avertirUneFois(`bornes:${force}:${nombreJoueurs}`, `[mini-jeu] BLINK_MINI_JEU=${force} : ${nombreJoueurs} joueurs hors de ${m.declaration.joueursMin}-${m.declaration.joueursMax}, sélection normale.`);
    } else {
      return m;
    }
  }
  // Télé muette : un jeu qui a besoin du son (blind test) serait injouable, on ne le tire pas.
  const capacites = p.s.sonTele === false ? CAPACITES_HOTE.filter((b) => b !== "audioTele") : CAPACITES_HOTE;
  const possibles = [...REGISTRE_MINI_JEUX.values()].filter(
    (m) => nombreJoueurs >= m.declaration.joueursMin && nombreJoueurs <= m.declaration.joueursMax && besoinsCouverts(m.declaration, capacites),
  );
  if (possibles.length === 0) return null;
  const dernier = p.s.historiqueMiniJeux[p.s.historiqueMiniJeux.length - 1];
  const autres = possibles.filter((m) => m.declaration.id !== dernier);
  const candidats = autres.length > 0 ? autres : possibles;
  // Un jeu pas encore joué passe avant les autres : une soirée montre tout le catalogue avant de se répéter.
  const fois = (m: ModuleMiniJeu): number => p.s.historiqueMiniJeux.filter((id) => id === m.declaration.id).length;
  const moins = Math.min(...candidats.map(fois));
  return p.rng.choisir(candidats.filter((m) => fois(m) === moins));
}

interface Verrou {
  enDemarrage: boolean;
  introDemandee: boolean;
  jeuDemande: boolean;
  /** Fin réelle de la phase jeu, imposée par le moteur (null avant le jeu). */
  finJeuA: number | null;
  /** Heure avant laquelle le jeu ne doit pas se terminer : 5 minutes après son début (null avant le jeu). */
  finAuPlusTotA: number | null;
  dureeJeuMs: number;
  /** Débit des messages par joueur : début de la fenêtre d’une seconde, compte, et journal déjà écrit. */
  debit: Map<IdJoueur, { debut: number; n: number; journalise: boolean }>;
}

/** Chrono réel du jeu en cours (pour les bots) : durée et heure de fin imposées par le moteur. */
export function chronoMiniJeu(p: Partie): { dureeJeuMs: number; finJeuA: number } | null {
  const v = verrous.get(p);
  return v && v.finJeuA !== null ? { dureeJeuMs: v.dureeJeuMs, finJeuA: v.finJeuA } : null;
}

/** Joueurs dont on peut attendre un message : humains connectés non partis + bots actifs (sauf ceux en panne). */
function idsPresents(p: Partie): Set<IdJoueur> {
  const mj = p.s.miniJeu;
  const resultat = new Set<IdJoueur>();
  if (!mj) return resultat;
  for (const id of mj.participants) {
    const j = p.trouver(id);
    if (!j) continue;
    if (j.estBot) {
      if (p.botsActifs && !p.bots.enPanne(id)) resultat.add(id);
    } else if (j.connecte && !mj.departs.includes(id)) {
      resultat.add(id);
    }
  }
  return resultat;
}

/** Joueurs réellement dans le tour pour le minimum : humains connectés non partis, et tous les bots. */
function nombrePresentsPourMinimum(p: Partie): number {
  const mj = p.s.miniJeu;
  if (!mj) return 0;
  return mj.participants.filter((id) => {
    const j = p.trouver(id);
    return !!j && (j.estBot || (j.connecte && !mj.departs.includes(id)));
  }).length;
}

const verrous = new WeakMap<Partie, Verrou>();

export function versJoueurMiniJeu(j: JoueurEtat): JoueurMiniJeu {
  return { id: j.id, pseudo: j.pseudo, avatar: j.astre, couleur: j.couleur, connecte: j.connecte || j.estBot, bot: j.estBot };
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
  const verrou: Verrou = { enDemarrage: false, introDemandee: false, jeuDemande: false, finJeuA: null, finAuPlusTotA: null, dureeJeuMs: 0, debit: new Map() };
  verrous.set(p, verrou);
  const alea = new Alea(graine);
  const participants = joueurs.map((j) => j.id);

  /**
   * Envoi d’une vue : sérialisable en JSON, ≤ 16 Ko, conforme au schéma s’il y en a un. Une vue invalide est
   * journalisée et NON envoyée (le jeu continue) ; une exception ici ne remonte jamais au mini-jeu.
   */
  const verifierVue = (vue: unknown, schema: Schema | undefined, cible: string): boolean => {
    const taille = tailleJson(vue);
    let raison: string | null = null;
    if (taille === null) raison = "non sérialisable en JSON";
    else if (taille > VUE_MAX_OCTETS) raison = `trop grosse (${taille} octets, ${VUE_MAX_OCTETS} au plus)`;
    else if (schema) raison = validerSchema(schema, vue, "vue");
    if (raison === null) return true;
    console.error(`[mini-jeu] vue refusée (${decl.id}, ${cible}, salle ${s.code}) : ${raison}`);
    return false;
  };

  const contexte: ContexteMiniJeu = {
    joueurs: joueurs.map(versJoueurMiniJeu),
    classementActuel: p.classement().filter((j) => p.estActif(j)).map((j) => j.id),
    nombreJoueurs: joueurs.length,
    graine,
    graineSoiree: deriverGraine(s.graine, 4242),
    reglages: { sonTele: p.s.sonTele ?? true },
    langue: "fr",
    numeroTour: s.tour,
    toursTotal: s.toursTotal,
    dejaJoue,
    horloge: {
      maintenant: () => p.horloge.maintenant(),
      // Minuteur du jeu : une exception dans le rappel annule le tour (erreurMiniJeu), jamais le serveur.
      apres: (ms, rappel) =>
        p.planifier(ms, () => {
          try {
            rappel();
          } catch (e) {
            erreurMiniJeu(p, e);
          }
        }),
    },
    alea: {
      suivant: () => alea.suivant(),
      entier: (min, max) => alea.entier(min, max),
      choisir: (liste) => alea.choisir(liste),
    },
    finJeuA: () => verrou.finJeuA,
    finAuPlusTotA: () => verrou.finAuPlusTotA,
    presents: () => idsPresents(p),
    classer: (scores, departage) => classerParScores(tirageAuSort(participants, graine), scores, departage),
    tele: {
      afficher: (vue) => {
        try {
          if (!verifierVue(vue, module.vues?.tele, "télé")) return;
          const en = p.miniJeuEnCours;
          if (en) en.derniereVueTele = vue;
          p.ecouteur.vueMiniJeu?.({ tele: true }, decl.id, vue);
        } catch (e) {
          console.error(`[mini-jeu] erreur à l’envoi d’une vue à la télé (${decl.id}, salle ${s.code}) :`, e);
        }
      },
    },
    telephone: (id) => ({
      afficher: (vue) => {
        try {
          if (!verifierVue(vue, module.vues?.telephone, `téléphone ${id}`)) return;
          const en = p.miniJeuEnCours;
          if (en) en.dernieresVues.set(id, vue);
          p.ecouteur.vueMiniJeu?.({ joueurId: id }, decl.id, vue);
          p.bots.vueMiniJeu(id);
        } catch (e) {
          console.error(`[mini-jeu] erreur à l’envoi d’une vue au téléphone ${id} (${decl.id}, salle ${s.code}) :`, e);
        }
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
        const tropTot = finTropTot(decl, { jeuMs: verrou.dureeJeuMs, finAuPlusTotA: verrou.finAuPlusTotA, maintenant: p.horloge.maintenant(), presents: idsPresents(p).size });
        if (tropTot) avertirUneFois(`trop-tot:${decl.id}`, `[mini-jeu] ${tropTot}`);
        if (verrou.enDemarrage) verrou.jeuDemande = true;
        else finJeu(p);
      },
    },
  };

  try {
    p.miniJeuEnCours = { module, instance: module.creer(contexte), derniereVueTele: null, dernieresVues: new Map() };
  } catch (e) {
    erreurMiniJeu(p, e);
    return;
  }
  const introMs = dureeIntroMs(p, dejaJoue);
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

/** Annule le tour (aucun classement, gain du rang ⌈N/2⌉ pour tous) et passe aux récompenses. */
function annulerTour(p: Partie, texte: string): void {
  const mj = p.s.miniJeu;
  if (mj) {
    mj.annule = true;
    mj.classement = null;
  }
  p.annulerMinuteurs();
  try {
    p.miniJeuEnCours?.instance.detruire();
  } catch (e) {
    console.error(`[mini-jeu] erreur dans detruire pendant l’annulation (salle ${p.s.code}) :`, e);
  }
  p.miniJeuEnCours = null;
  p.s.sousPhase = null;
  p.evenement({ type: "message", texte });
  p.aller("recompenses");
}

function erreurMiniJeu(p: Partie, e: unknown): void {
  console.error(`[mini-jeu] erreur (salle ${p.s.code}, phase ${p.s.phase}, mini-jeu ${p.s.miniJeu?.id ?? "?"}) : tour annulé.`, e);
  if (p.s.phase !== "mini_jeu" || !p.s.miniJeu || p.s.miniJeu.annule) return;
  annulerTour(p, "Le mini-jeu a rencontré un problème : le tour continue.");
}

/** Chemin d’annulation pour le cœur (exception d’un minuteur du moteur pendant un mini-jeu). */
export function abandonnerMiniJeu(p: Partie, e: unknown): void {
  erreurMiniJeu(p, e);
}

/**
 * Vérifie le minimum de joueurs présents en cours de jeu. Sous le minimum déclaré : tour annulé proprement
 * (game-design/08, « Abandon »). Si le jeu autorise le retour (`retourAutorise`), on attend la fin de la phase jeu
 * pour trancher (le joueur a pu revenir) ; sinon l’annulation est immédiate.
 */
export function verifierMinimumMiniJeu(p: Partie, aLaFin = false): boolean {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  if (p.s.phase !== "mini_jeu" || !mj || !en || mj.sousPhase !== "jeu" || mj.annule) return false;
  if (nombrePresentsPourMinimum(p) >= en.module.declaration.joueursMin) return false;
  if (!aLaFin && en.module.declaration.retourAutorise) return false;
  annulerTour(p, "Trop de joueurs ont quitté : le mini-jeu est annulé, le tour continue.");
  return true;
}

const dureeIntroMs = (p: Partie, dejaJoue: boolean): number => (dejaJoue ? Math.min(p.durees.introMiniJeuConnuMs, p.durees.introMiniJeuMs) : p.durees.introMiniJeuMs);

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
  const introMs = dureeIntroMs(p, dejaJoue);
  const jeuMs = dureeJeuMs(decl, introMs, p.durees.resultatsMiniJeuMs);
  // Fin réelle, connue du jeu dès demarrerJeu (ctx.finJeuA()) : la même que le minuteur et `phaseFinA`.
  verrou.dureeJeuMs = jeuMs;
  verrou.finJeuA = p.horloge.maintenant() + jeuMs;
  verrou.finAuPlusTotA = p.horloge.maintenant() + dureeMinimaleMs(decl, jeuMs);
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
  p.bots.planifierMiniJeu();
}

/** Un bot en panne est déjà sorti de `ctx.presents()` : on prévient le jeu, comme pour un départ, qu’il n’attende plus. */
export function prevenirBotEnPanne(p: Partie, id: IdJoueur): void {
  try {
    p.miniJeuEnCours?.instance.joueurDeconnecte(id);
  } catch (e) {
    erreurMiniJeu(p, e);
  }
}

/** Valide le classement rendu : complet, sans doublon, uniquement les participants. */
function classementValide(resultat: ResultatMiniJeu, participants: IdJoueur[]): boolean {
  const c = resultat?.classement;
  if (!Array.isArray(c) || c.length !== participants.length) return false;
  return new Set(c).size === c.length && c.every((id) => participants.includes(id));
}

function finJeu(p: Partie): void {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  if (!mj || !en || mj.sousPhase !== "jeu") return;
  // Sous le minimum de joueurs à la fin du jeu : annulation propre, même si le retour était autorisé.
  if (verifierMinimumMiniJeu(p, true)) return;
  p.annulerMinuteurs();
  let resultat: ResultatMiniJeu | null = null;
  try {
    resultat = en.instance.terminer();
  } catch (e) {
    erreurMiniJeu(p, e);
    return;
  }
  if (!classementValide(resultat, mj.participants)) {
    erreurMiniJeu(p, new Error("Classement invalide"));
    return;
  }
  // Les joueurs partis (et non revenus) sont classés derniers : le premier parti est le dernier.
  const partis = mj.departs.filter((id) => mj.participants.includes(id));
  const devant = resultat.classement.filter((id) => !partis.includes(id));
  mj.classement = [...devant, ...[...partis].reverse()];
  mj.faitsMarquants = resultat.faitsMarquants ?? [];
  mj.sousPhase = "resultats";
  p.s.sousPhase = "resultats";
  try {
    en.instance.demarrerResultats();
  } catch (e) {
    console.error(`[mini-jeu] erreur à l’affichage des résultats (salle ${p.s.code}) :`, e);
  }
  p.minuterPhase(p.durees.resultatsMiniJeuMs, () => finResultats(p));
}

function finResultats(p: Partie): void {
  const en = p.miniJeuEnCours;
  try {
    en?.instance.detruire();
  } catch (e) {
    console.error(`[mini-jeu] erreur dans detruire (salle ${p.s.code}) :`, e);
  }
  p.miniJeuEnCours = null;
  p.s.sousPhase = null;
  p.aller("recompenses");
}

/** Outil de secours : fait comme si le temps de l’étape en cours (annonce, jeu, résultats) était écoulé. */
export function avancerMiniJeu(p: Partie): void {
  const sousPhase = p.s.miniJeu?.sousPhase;
  if (sousPhase === "intro") finIntro(p);
  else if (sousPhase === "jeu") finJeu(p);
  else finResultats(p);
}

/** Outil de secours : annule le mini-jeu en cours, tout le monde reçoit le même gain. */
export function annulerMiniJeu(p: Partie): void {
  annulerTour(p, "Le mini-jeu est annulé : tout le monde reçoit les mêmes pièces.");
}

export function messageMiniJeu(p: Partie, j: JoueurEtat, message: unknown): void {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  if (p.s.phase !== "mini_jeu" || !mj || !en) throw new ErreurJeu("hors_phase", "Aucun mini-jeu n’est en cours.");
  if (!mj.participants.includes(j.id)) throw new ErreurJeu("spectateur", "Tu regardes ce mini-jeu : tu joueras au prochain.");
  if (mj.departs.includes(j.id) && !en.module.declaration.retourAutorise) {
    throw new ErreurJeu("hors_jeu", "Tu as quitté ce mini-jeu.");
  }
  const verrou = verrous.get(p);
  // Le jeu ne reçoit des messages que pendant sa phase, et jamais après la fin imposée par le moteur.
  if (mj.sousPhase !== "jeu" || (verrou?.finJeuA != null && p.horloge.maintenant() > verrou.finJeuA)) {
    throw new ErreurJeu("hors_phase", "Le jeu n’est pas en cours.");
  }
  // Taille (2 Ko sérialisé), puis débit (10 messages par seconde et par joueur, le surplus est ignoré), puis schéma.
  const taille = tailleJson(message);
  if (taille === null || taille > MESSAGE_MAX_OCTETS) throw new ErreurJeu("message_invalide", "Message trop gros ou invalide.");
  if (verrou) {
    const maintenant = p.horloge.maintenant();
    const d = verrou.debit.get(j.id) ?? { debut: maintenant, n: 0, journalise: false };
    if (maintenant - d.debut >= 1000) {
      d.debut = maintenant;
      d.n = 0;
    }
    d.n++;
    verrou.debit.set(j.id, d);
    if (d.n > DEBIT_MAX_MESSAGES_PAR_SECONDE) {
      if (!d.journalise) {
        d.journalise = true;
        console.warn(`[mini-jeu] débit dépassé (${DEBIT_MAX_MESSAGES_PAR_SECONDE}/s) par ${j.id} (salle ${p.s.code}, ${mj.id}) : messages ignorés.`);
      }
      return;
    }
  }
  if (en.module.messages) {
    const raison = validerSchema(en.module.messages, message);
    if (raison !== null) throw new ErreurJeu("message_invalide", "Message invalide.");
  }
  let reponse: void | string;
  try {
    reponse = en.instance.recevoir(j.id, message);
  } catch (e) {
    console.error(`[mini-jeu] erreur dans recevoir (salle ${p.s.code}, ${mj.id}) :`, e);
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
