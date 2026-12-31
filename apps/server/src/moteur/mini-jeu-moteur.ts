// Pilotage du mini-jeu : sélection, cycle de vie, déconnexions, validation du résultat.
//
// Cycle (sous-phases de la phase `mini_jeu`) :
//   première fois dans la partie : `intro` (film du mini-jeu), `entrainement` (une manche pour de faux), `jeu`, `resultats` ;
//   ensuite :                      `intro` (rappel de 7 s, sans film), `jeu`, `resultats`.
// L’entraînement a sa propre instance du module (`ctx.entrainement`, une seule manche, une autre graine). Son résultat, ses
// souvenirs et ses départs sont jetés, puis une instance neuve joue le vrai jeu. Une instance remplacée ne peut plus rien
// faire : ses vues, ses signaux et ses minuteurs sont sans effet (`Verrou`).
import { dureeMs, JOUEURS_MIN, type IdJoueur, type VoteDePassage } from "@blink/shared";
import { REGISTRE_MINI_JEUX } from "../mini-jeux/index.js";
import type { ContexteMiniJeu, JoueurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "../mini-jeux/contrat.js";
import { classerParScores, tirageAuSort } from "../mini-jeux/classement.js";
import { tailleJson, validerSchema, type Schema } from "../mini-jeux/schema.js";
import { besoinsCouverts, CAPACITES_HOTE, DEBIT_MAX_MESSAGES_PAR_SECONDE, dureeJeuMs, ENTRAINEMENT_MAX_MS, MESSAGE_MAX_OCTETS, VUE_MAX_OCTETS } from "../mini-jeux/verification.js";
import { Alea, deriverGraine } from "./alea.js";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import { dejaPresente, jouerPresentation, noterPresente, presentationAJouer, terminerPresentation, toutLeMondePasse, votantsPassage } from "./presentation-moteur.js";
import { garderSouvenirs } from "./souvenirs-moteur.js";
import type { JoueurEtat, MiniJeuEtat } from "./types.js";

const avertis = new Set<string>();
function avertirUneFois(cle: string, texte: string): void {
  if (avertis.has(cle)) return;
  avertis.add(cle);
  console.warn(texte);
}

/** Mini-jeux du registre jouables avec cette table : nombre de joueurs, et ce que la télé sait faire en ce moment. */
function miniJeuxPossibles(p: Partie, nombreJoueurs: number): ModuleMiniJeu[] {
  // Télé muette : un jeu qui a besoin du son (blind test) serait injouable, on ne le tire pas.
  const capacites = p.s.sonTele === false ? CAPACITES_HOTE.filter((b) => b !== "audioTele") : CAPACITES_HOTE;
  return [...REGISTRE_MINI_JEUX.values()].filter(
    (m) => nombreJoueurs >= m.declaration.joueursMin && nombreJoueurs <= m.declaration.joueursMax && besoinsCouverts(m.declaration, capacites),
  );
}

/**
 * Assez de joueurs pour un mini-jeu ? Absent depuis un tour entier ou plus : il ne reviendra pas pendant ce mini-jeu. Sans
 * lui, à trois, les autres joueraient toute la partie pour la voir annulée à la fin.
 */
function tableSuffisante(joueurs: readonly JoueurEtat[]): boolean {
  return joueurs.filter((j) => j.estBot || j.connecte || j.toursAbsence === 0).length >= JOUEURS_MIN;
}

/**
 * Entrée de `transition_mini_jeu` : le mini-jeu est tiré maintenant, pour que la roue de la télé s’arrête dessus. Rend la
 * durée de la phase : avec une télé et au moins deux choix, la roue a le temps de tourner puis de montrer le résultat ;
 * sinon, rien n’est ajouté.
 */
export function preparerMiniJeu(p: Partie): number {
  const s = p.s;
  const joueurs = p.joueursEnPriorite();
  const module = tableSuffisante(joueurs) ? selectionnerMiniJeu(p, joueurs.length) : null;
  s.roue = null;
  if (!module) return p.durees.transitionMiniJeuMs;
  const id = module.declaration.id;
  const choix = miniJeuxPossibles(p, joueurs.length).map((m) => m.declaration.id);
  if (!choix.includes(id)) choix.push(id); // imposé par `BLINK_MINI_JEU`
  const tourne = p.teleConnectee && choix.length > 1;
  s.roue = { tireId: id, choix, arretA: tourne ? p.horloge.maintenant() + dureeMs("roue_mini_jeu") : null };
  return tourne ? dureeMs("roue_mini_jeu") + dureeMs("roue_resultat") : p.durees.transitionMiniJeuMs;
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
  const possibles = miniJeuxPossibles(p, nombreJoueurs);
  if (possibles.length === 0) return null;
  const dernier = p.s.historiqueMiniJeux[p.s.historiqueMiniJeux.length - 1];
  const autres = possibles.filter((m) => m.declaration.id !== dernier);
  const candidats = autres.length > 0 ? autres : possibles;
  // Un jeu pas encore joué passe avant les autres : une soirée montre tout le catalogue avant de se répéter.
  const fois = (m: ModuleMiniJeu): number => p.s.historiqueMiniJeux.filter((id) => id === m.declaration.id).length;
  const moins = Math.min(...candidats.map(fois));
  return p.rng.choisir(candidats.filter((m) => fois(m) === moins));
}

/** Un appui destiné à l’entraînement peut arriver juste après sa fin : le vrai jeu ne l’écoute pas. */
const SURDITE_APRES_ENTRAINEMENT_MS = 700;

/** Ce que le moteur sait d’une instance du module, hors état sérialisé. Une instance remplacée perd son verrou. */
interface Verrou {
  entrainement: boolean;
  graine: number;
  enDemarrage: boolean;
  introDemandee: boolean;
  jeuDemande: boolean;
  /** Fin réelle de la phase jeu (ou de l’entraînement), imposée par le moteur (null avant). */
  finJeuA: number | null;
  dureeJeuMs: number;
  /** Les messages des téléphones sont ignorés jusqu’à cette heure. */
  sourdJusquA: number;
  /**
   * Vues retenues, par destinataire, pendant que l’instance du vrai jeu passe son intro d’un trait : seule la dernière de
   * chacun part, sans un éclair d’écran d’intro. Null : les vues partent tout de suite.
   */
  vuesRetenues: Map<string, () => void> | null;
  /** Le jeu rend son résultat : les joueurs partis passent derrière, sur son écran comme aux récompenses. */
  termine: boolean;
  /** Débit des messages par joueur : début de la fenêtre d’une seconde, compte, et journal déjà écrit. */
  debit: Map<IdJoueur, { debut: number; n: number; journalise: boolean }>;
}

/** Chrono réel du jeu en cours (pour les bots) : durée et heure de fin imposées par le moteur, graine de l’instance. */
export function chronoMiniJeu(p: Partie): { dureeJeuMs: number; finJeuA: number; graine: number } | null {
  const v = verrous.get(p);
  return v && v.finJeuA !== null ? { dureeJeuMs: v.dureeJeuMs, finJeuA: v.finJeuA, graine: v.graine } : null;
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
  const suffisante = tableSuffisante(joueurs);
  // Le tirage fait pour la roue tient tant que la table peut encore le jouer ; sinon (départ, son coupé), on retire.
  const tire = s.roue?.tireId;
  s.roue = null;
  const annonce = tire === undefined ? undefined : miniJeuxPossibles(p, joueurs.length).find((m) => m.declaration.id === tire);
  const module = !suffisante ? null : (annonce ?? selectionnerMiniJeu(p, joueurs.length));
  if (!module) {
    // Aucun mini-jeu jouable : le tour est traité comme annulé.
    if (!suffisante) p.evenement({ type: "message", texte: "Il manque un joueur\u00A0: pas de mini-jeu ce tour-ci." });
    s.miniJeu = { id: "aucun", numero: s.historiqueMiniJeux.length + 1, graine: 0, sousPhase: "resultats", participants: joueurs.map((j) => j.id), departs: [], classement: null, annule: true, faitsMarquants: [] };
    p.aller("recompenses");
    return;
  }
  const decl = module.declaration;
  const numero = s.historiqueMiniJeux.length + 1;
  const dejaJoue = s.historiqueMiniJeux.includes(decl.id);
  s.miniJeu = {
    id: decl.id,
    numero,
    graine: deriverGraine(s.graine, numero * 31 + s.tour),
    sousPhase: "intro",
    participants: joueurs.map((j) => j.id),
    departs: joueurs.filter((j) => !j.estBot && !j.connecte).map((j) => j.id),
    classement: null,
    annule: false,
    faitsMarquants: [],
    passes: [],
  };
  s.historiqueMiniJeux.push(decl.id);
  s.sousPhase = "intro";
  const avecFilm = !dejaJoue && presentationAJouer(p, decl.id);
  const avecEntrainement = !dejaJoue && !dejaPresente(p, cleEntrainementFait(decl.id)) && votantsEntrainement(p).length > 0;
  const verrou = creerInstance(p, module, avecEntrainement);
  if (!verrou || !demarrerIntro(p, verrou)) return;
  if (avecFilm) jouerPresentation(p, decl.id, () => finIntro(p));
  else if (verrou.introDemandee) finIntro(p);
  // Film déjà vu (partie reprise après un redémarrage) : le rappel suffit, comme pour un jeu déjà joué.
  else p.minuterPhase(dureeIntroMs(p, dejaJoue || dejaPresente(p, decl.id)), () => finIntro(p));
}

/** Entraînement déjà fait dans cette partie (`EtatMoteur.presentationsVues`). */
const cleEntrainementFait = (id: string): string => `entrainement:${id}`;

/** Humains dont le vote « Passer » compte pendant l’entraînement : ceux qui jouent ce mini-jeu et sont connectés. */
function votantsEntrainement(p: Partie): JoueurEtat[] {
  const participants = p.s.miniJeu?.participants ?? [];
  return votantsPassage(p).filter((j) => participants.includes(j.id));
}

/**
 * Crée une instance du module, pour l’entraînement ou pour le vrai jeu, et en fait l’instance en cours : la précédente n’a
 * plus aucun effet. Rend `null` si le module a levé une exception (le tour est alors annulé).
 */
function creerInstance(p: Partie, module: ModuleMiniJeu, entrainement: boolean): Verrou | null {
  const s = p.s;
  const mj = s.miniJeu as MiniJeuEtat;
  const decl = module.declaration;
  const joueurs = mj.participants.map((id) => p.joueur(id));
  const graine = entrainement ? deriverGraine(mj.graine, 555) : mj.graine;
  const verrou: Verrou = {
    entrainement,
    graine,
    enDemarrage: false,
    introDemandee: false,
    jeuDemande: false,
    finJeuA: null,
    dureeJeuMs: 0,
    sourdJusquA: 0,
    vuesRetenues: null,
    termine: false,
    debit: new Map(),
  };
  verrous.set(p, verrou);
  p.miniJeuEnCours = null;
  p.bots.oublierPilote();
  const enCours = (): boolean => verrous.get(p) === verrou;
  const envoyerVue = (cible: string, envoi: () => void): void => {
    if (verrou.vuesRetenues) verrou.vuesRetenues.set(cible, envoi);
    else envoi();
  };
  const alea = new Alea(graine);
  const participants = [...mj.participants];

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
    // L’entraînement ne dévoile rien du vrai jeu : ni sa graine, ni celle de la soirée.
    graineSoiree: deriverGraine(s.graine, entrainement ? 4243 : 4242),
    reglages: { sonTele: p.s.sonTele ?? true },
    langue: "fr",
    numeroTour: s.tour,
    toursTotal: s.toursTotal,
    dejaJoue: s.historiqueMiniJeux.filter((id) => id === decl.id).length > 1,
    manches: entrainement ? 1 : (decl.manches ?? 1),
    entrainement,
    horloge: {
      maintenant: () => p.horloge.maintenant(),
      // Minuteur du jeu : une exception dans le rappel annule le tour (erreurInstance), jamais le serveur.
      apres: (ms, rappel) => {
        if (!enCours()) return { annuler: () => undefined };
        return p.planifier(ms, () => {
          if (!enCours()) return;
          try {
            rappel();
          } catch (e) {
            erreurInstance(p, verrou, e);
          }
        });
      },
    },
    alea: {
      suivant: () => alea.suivant(),
      entier: (min, max) => alea.entier(min, max),
      choisir: (liste) => alea.choisir(liste),
    },
    finJeuA: () => verrou.finJeuA,
    presents: () => idsPresents(p),
    classer: (scores, departage) => {
      const classement = classerParScores(tirageAuSort(participants, graine), scores, departage);
      return verrou.termine ? partisDerniers(classement, s.miniJeu?.departs ?? []) : classement;
    },
    tele: {
      afficher: (vue) => {
        try {
          if (!enCours() || !verifierVue(vue, module.vues?.tele, "télé")) return;
          const en = p.miniJeuEnCours;
          if (en) en.derniereVueTele = vue;
          envoyerVue("tele", () => p.ecouteur.vueMiniJeu?.({ tele: true }, decl.id, vue));
        } catch (e) {
          console.error(`[mini-jeu] erreur à l’envoi d’une vue à la télé (${decl.id}, salle ${s.code}) :`, e);
        }
      },
    },
    telephone: (id) => ({
      afficher: (vue) => {
        try {
          if (!enCours() || !verifierVue(vue, module.vues?.telephone, `téléphone ${id}`)) return;
          const en = p.miniJeuEnCours;
          if (en) en.dernieresVues.set(id, vue);
          envoyerVue(id, () => {
            p.ecouteur.vueMiniJeu?.({ joueurId: id }, decl.id, vue);
            p.bots.vueMiniJeu(id);
          });
        } catch (e) {
          console.error(`[mini-jeu] erreur à l’envoi d’une vue au téléphone ${id} (${decl.id}, salle ${s.code}) :`, e);
        }
      },
    }),
    signaler: {
      introTerminee: () => {
        // Pendant un film, ce sont les votes et la télé qui décident.
        if (!enCours() || mj.sousPhase !== "intro" || s.presentation) return;
        if (verrou.enDemarrage) verrou.introDemandee = true;
        else finIntro(p);
      },
      jeuTermine: () => {
        if (!enCours() || (mj.sousPhase !== "jeu" && mj.sousPhase !== "entrainement")) return;
        if (verrou.enDemarrage) verrou.jeuDemande = true;
        else if (entrainement) finEntrainement(p);
        else finJeu(p);
      },
    },
  };

  try {
    p.miniJeuEnCours = { module, instance: module.creer(contexte), derniereVueTele: null, dernieresVues: new Map() };
  } catch (e) {
    erreurMiniJeu(p, e);
    return null;
  }
  return verrou;
}

/** Appelle `demarrerIntro` de l’instance en cours. Rend `false` si elle a échoué (tour annulé). */
function demarrerIntro(p: Partie, verrou: Verrou): boolean {
  verrou.enDemarrage = true;
  try {
    p.miniJeuEnCours?.instance.demarrerIntro();
  } catch (e) {
    erreurMiniJeu(p, e);
    return false;
  }
  verrou.enDemarrage = false;
  return true;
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

/**
 * Exception d’une instance, hors de `recevoir`. À l’entraînement, rien ne compte : on passe au vrai jeu, qui annulera le tour
 * s’il échoue à son tour. Une instance déjà remplacée ne gêne plus personne : son erreur est seulement journalisée.
 */
function erreurInstance(p: Partie, verrou: Verrou, e: unknown): void {
  if (verrous.get(p) !== verrou) {
    console.error(`[mini-jeu] erreur d’une instance déjà terminée (salle ${p.s.code}) :`, e);
    return;
  }
  if (p.s.miniJeu?.sousPhase !== "entrainement") {
    erreurMiniJeu(p, e);
    return;
  }
  console.error(`[mini-jeu] erreur pendant l’entraînement (salle ${p.s.code}, ${p.s.miniJeu.id}) : place au vrai jeu.`, e);
  finEntrainement(p);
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

/** Fin de l’intro (film, rappel ou règle) : place à l’entraînement s’il est prévu, sinon au jeu. */
function finIntro(p: Partie): void {
  const mj = p.s.miniJeu;
  const verrou = verrous.get(p);
  if (!mj || !p.miniJeuEnCours || !verrou || mj.sousPhase !== "intro" || p.s.presentation) return;
  p.annulerMinuteurs();
  if (!verrou.entrainement) demarrerPhaseJeu(p, verrou);
  else if (votantsEntrainement(p).length > 0) demarrerPhaseJeu(p, verrou);
  else remplacerParLeVraiJeu(p); // plus aucun humain connecté : personne à entraîner
}

/** L’instance en cours commence à jouer : pour de vrai, ou pour l’entraînement. */
function demarrerPhaseJeu(p: Partie, verrou: Verrou): void {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  if (!mj || !en) return;
  const { entrainement } = verrou;
  mj.sousPhase = entrainement ? "entrainement" : "jeu";
  p.s.sousPhase = mj.sousPhase;
  if (verifierMinimumMiniJeu(p)) return; // des joueurs sont partis avant le début, et le jeu ne les reprend pas
  const decl = en.module.declaration;
  const dejaJoue = p.s.historiqueMiniJeux.filter((id) => id === decl.id).length > 1;
  const dureeMs = dureeJeuMs(decl, dureeIntroMs(p, dejaJoue), p.durees.resultatsMiniJeuMs);
  const jeuMs = entrainement ? Math.min(ENTRAINEMENT_MAX_MS, dureeMs) : dureeMs;
  // Fin réelle, connue du jeu dès demarrerJeu (ctx.finJeuA()) : la même que le minuteur et `phaseFinA`.
  verrou.dureeJeuMs = jeuMs;
  verrou.finJeuA = p.horloge.maintenant() + jeuMs;
  verrou.enDemarrage = true;
  try {
    en.instance.demarrerJeu();
  } catch (e) {
    erreurInstance(p, verrou, e);
    return;
  }
  verrou.enDemarrage = false;
  const retenues = verrou.vuesRetenues;
  verrou.vuesRetenues = null;
  for (const envoyer of retenues?.values() ?? []) envoyer();
  const fin = entrainement ? finEntrainement : finJeu;
  if (verrou.jeuDemande) {
    fin(p);
    return;
  }
  p.minuterPhase(jeuMs, () => fin(p));
  p.bots.planifierMiniJeu();
}

/** Fin de l’entraînement (terminé, passé par tous, ou au bout de son temps) : tout est jeté, le vrai jeu commence. */
function finEntrainement(p: Partie): void {
  if (p.s.miniJeu?.sousPhase !== "entrainement" || !p.miniJeuEnCours) return;
  noterPresente(p, cleEntrainementFait(p.s.miniJeu.id));
  remplacerParLeVraiJeu(p);
}

/** Jette l’instance d’entraînement et lance le vrai jeu avec une instance neuve, sans repasser par une intro. */
function remplacerParLeVraiJeu(p: Partie): void {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  if (!mj || !en) return;
  p.annulerMinuteurs();
  verrous.delete(p); // dès maintenant, l’ancienne instance n’a plus d’effet, même dans `detruire`
  try {
    en.instance.detruire();
  } catch (e) {
    console.error(`[mini-jeu] erreur dans detruire après l’entraînement (salle ${p.s.code}) :`, e);
  }
  mj.sousPhase = "intro";
  p.s.sousPhase = "intro";
  mj.passes = [];
  // Qui est là maintenant joue le vrai jeu, même s’il a manqué l’entraînement.
  mj.departs = mj.participants.filter((id) => {
    const j = p.trouver(id);
    return !j || (!j.estBot && !j.connecte);
  });
  const verrou = creerInstance(p, en.module, false);
  if (!verrou) return;
  verrou.vuesRetenues = new Map();
  verrou.sourdJusquA = p.horloge.maintenant() + SURDITE_APRES_ENTRAINEMENT_MS;
  if (demarrerIntro(p, verrou)) demarrerPhaseJeu(p, verrou);
}

/** Vote « Passer » pendant l’entraînement. Une clé d’un autre écran (appui tardif) est ignorée. */
export function voterEntrainement(p: Partie, j: JoueurEtat, cle: string): void {
  const mj = p.s.miniJeu;
  if (p.s.phase !== "mini_jeu" || mj?.sousPhase !== "entrainement" || cle !== cleVoteEntrainement(mj)) return;
  mj.passes ??= [];
  if (!mj.passes.includes(j.id) && votantsEntrainement(p).includes(j)) mj.passes.push(j.id);
  p.signaler();
  recompterEntrainement(p);
}

/** Après un vote, un départ ou un retour : l’entraînement s’arrête si tous ceux qui sont là veulent passer. */
export function recompterEntrainement(p: Partie): void {
  const mj = p.s.miniJeu;
  if (p.enPause || p.s.phase !== "mini_jeu" || mj?.sousPhase !== "entrainement") return;
  if (toutLeMondePasse(votantsEntrainement(p), mj.passes ?? [])) finEntrainement(p);
}

const cleVoteEntrainement = (mj: MiniJeuEtat): string => `entrainement:${mj.numero}`;

/** Votes « Passer » de l’entraînement en cours, pour l’état public ; `null` hors entraînement. */
export function entrainementPublic(p: Partie): VoteDePassage | null {
  const mj = p.s.miniJeu;
  if (mj?.sousPhase !== "entrainement") return null;
  const votants = votantsEntrainement(p).map((j) => j.id);
  return { cle: cleVoteEntrainement(mj), passes: (mj.passes ?? []).filter((id) => votants.includes(id)), attendus: votants.length };
}

/** Un bot en panne est déjà sorti de `ctx.presents()` : on prévient le jeu, comme pour un départ, qu’il n’attende plus. */
export function prevenirBotEnPanne(p: Partie, id: IdJoueur): void {
  const verrou = verrous.get(p);
  try {
    p.miniJeuEnCours?.instance.joueurDeconnecte(id);
  } catch (e) {
    if (verrou) erreurInstance(p, verrou, e);
  }
}

/** Valide le classement rendu : complet, sans doublon, uniquement les participants. */
function classementValide(resultat: ResultatMiniJeu, participants: IdJoueur[]): boolean {
  const c = resultat?.classement;
  if (!Array.isArray(c) || c.length !== participants.length) return false;
  return new Set(c).size === c.length && c.every((id) => participants.includes(id));
}

/** Les joueurs partis à la fin du classement, le premier parti tout au bout. */
function partisDerniers(classement: IdJoueur[], departs: readonly IdJoueur[]): IdJoueur[] {
  const partis = departs.filter((id) => classement.includes(id));
  return [...classement.filter((id) => !partis.includes(id)), ...partis.reverse()];
}

function finJeu(p: Partie): void {
  const mj = p.s.miniJeu;
  const en = p.miniJeuEnCours;
  if (!mj || !en || mj.sousPhase !== "jeu") return;
  // Sous le minimum de joueurs à la fin du jeu : annulation propre, même si le retour était autorisé.
  if (verifierMinimumMiniJeu(p, true)) return;
  p.annulerMinuteurs();
  let resultat: ResultatMiniJeu | null = null;
  const verrou = verrous.get(p);
  if (verrou) verrou.termine = true;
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
  mj.classement = partisDerniers(resultat.classement, mj.departs);
  mj.faitsMarquants = resultat.faitsMarquants ?? [];
  garderSouvenirs(p, resultat.souvenirs);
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

/** Outil de secours : fait comme si le temps de l’étape en cours (film, annonce, entraînement, jeu, résultats) était écoulé. */
export function avancerMiniJeu(p: Partie): void {
  if (terminerPresentation(p)) return;
  const sousPhase = p.s.miniJeu?.sousPhase;
  if (sousPhase === "intro") finIntro(p);
  else if (sousPhase === "entrainement") finEntrainement(p);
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
    throw new ErreurJeu("hors_jeu", mj.sousPhase === "entrainement" ? "L’essai a déjà commencé. Tu joues dans un instant." : "Tu as quitté ce mini-jeu.");
  }
  const verrou = verrous.get(p);
  // Le jeu ne reçoit des messages que pendant sa phase, et jamais après la fin imposée par le moteur.
  if ((mj.sousPhase !== "jeu" && mj.sousPhase !== "entrainement") || (verrou?.finJeuA != null && p.horloge.maintenant() > verrou.finJeuA)) {
    throw new ErreurJeu("hors_phase", "Le jeu n’est pas en cours.");
  }
  if (verrou && !j.estBot && p.horloge.maintenant() < verrou.sourdJusquA) return; // un appui parti pendant l’entraînement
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
