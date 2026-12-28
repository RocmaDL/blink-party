// Le tour d’un joueur (phase « tour_joueur »), découpé en étapes (spec de la refonte, section 7) :
//   annonce → choix → de → deplacement ⇄ (route | blink | station | attraction) → [station | attraction] → case → [duel]
//   → fin → joueur suivant.
// Chaque étape à montrer attend la télé (`attendreTele`, jamais bloquant) ; chaque étape qui attend un joueur a un
// délai (table de rythme) puis joue le choix par défaut. Un joueur déconnecté joue seul après `auto_absent` (1,5 s).
import { dureeMs, type EtapeTourJoueur, type IdCase } from "@blink/shared";
import { REGISTRE_CASES } from "../cases/index.js";
import { attractionAVisiter, entrerAttraction, halteAttraction, repondreAttraction, suiteAttraction } from "./attraction-moteur.js";
import { acheterBlink, peutAcheterBlink } from "./blink-moteur.js";
import { adversaireDuel, entrerDuel, jouerDuelAuto, planifierDuel } from "./duel-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { aUnSecondDe, deCommun, ramasserColis } from "./evenements-effets.js";
import type { Partie } from "./partie.js";
import { nouveauTourJoueur } from "./partie.js";
import { presenterNotionSiNouvelle } from "./notions.js";
import { annoncerParis, attenteParisMs, fermerParis, ouvrirParis, reglerParis } from "./paris-moteur.js";
import { payerPeage } from "./pousses-moteur.js";
import { calculerChoixRoute, choisirRoute, routeParDefaut, sortiesPour } from "./route-moteur.js";
import { resoudreCaseJoueur } from "./resolution-moteur.js";
import { fermerStationJoueur, halteStation, ouvrirFenetreStation, peutAcheterStation } from "./station-moteur.js";
import { attendreTele } from "./synchro-tele.js";
import type { JoueurEtat } from "./types.js";

function actif(p: Partie): JoueurEtat {
  const id = p.s.joueurActifId;
  if (!id) throw new Error("Aucun joueur actif.");
  return p.joueur(id);
}

/** Joueur humain déconnecté : il ne répond plus (les bots sont pilotés par le gestionnaire de bots). */
export function estAbsent(j: JoueurEtat): boolean {
  return !j.estBot && !j.connecte;
}

const ETAPES_ATTENTE: EtapeTourJoueur[] = ["choix", "route", "station", "attraction"];

export function entrerEtape(p: Partie, etape: EtapeTourJoueur): void {
  p.annulerMinuteurs();
  p.echeanceEtapeA = null;
  p.s.etape = etape;
  p.s.phaseFinA = null;
  if (etape !== "attraction") p.s.attraction = null;
  if (etape !== "duel") p.s.duel = null;
  p.s.notionEnCours = null; // une notion ne dure que le temps de l’étape où elle est présentée
  p.signaler();
}

/**
 * Étape qui attend le joueur : délai normal, ou 1,5 s s’il est absent ; puis choix par défaut. L’échéance normale
 * (`echeanceEtapeA`) est retenue pour toute l’étape : un retour du joueur ne la rallonge jamais.
 */
export function attendreJoueur(p: Partie, j: JoueurEtat, delaiMs: number): void {
  p.echeanceEtapeA = p.horloge.maintenant() + delaiMs;
  planifierAttenteJoueur(p, j);
}

/** (Re)programme l’attente de l’étape : 1,5 s si le joueur est absent, sinon ce qui reste jusqu’à l’échéance. */
function planifierAttenteJoueur(p: Partie, j: JoueurEtat): void {
  const restant = Math.max(0, (p.echeanceEtapeA ?? p.horloge.maintenant()) - p.horloge.maintenant());
  p.minuterPhase(estAbsent(j) ? Math.min(dureeMs("auto_absent"), restant) : restant, () => jouerAuto(p));
}

function delaiEtape(etape: EtapeTourJoueur): number {
  return dureeMs(etape === "choix" ? "choix_max" : etape === "route" ? "route_max" : etape === "attraction" ? "attraction_max" : "achat_max");
}

// ---------- Enchaînement des joueurs ----------

/** Passe au joueur suivant de l’ordre de passage, ou au mini-jeu quand tous ont joué. */
export function prochainJoueurDuTour(p: Partie): void {
  const s = p.s;
  let i = s.indexJoueurActif + 1;
  while (i < s.ordre.length) {
    const j = p.trouver(s.ordre[i] as string);
    if (j && !j.retire && p.estActif(j)) break;
    i++;
  }
  if (i >= s.ordre.length) {
    s.indexJoueurActif = -1;
    s.joueurActifId = null;
    p.aller("transition_mini_jeu");
    return;
  }
  s.indexJoueurActif = i;
  s.joueurActifId = s.ordre[i] as string;
  p.aller("tour_joueur");
}

/** Entrée de la phase « tour_joueur » pour le joueur désigné par `joueurActifId`. */
export function entrerTourJoueur(p: Partie, joueurId: string): void {
  const s = p.s;
  const j = p.joueur(joueurId);
  s.joueurActifId = joueurId;
  // Un Bouclier posé au tour précédent expire ; une Ancre jetée par un autre joueur s’applique à ce tour.
  const { ancre } = j.tour.modif;
  const rattrapage = j.tour.valeurRattrapage;
  j.tour = nouveauTourJoueur();
  j.tour.modif.ancre = ancre;
  j.tour.valeurRattrapage = rattrapage;
  s.scenesCeTour = 0;
  s.pasRestants = null;
  if (s.station) {
    s.station.presents = [];
    s.station.ouverte = false;
    s.station.fenetreFinA = null;
  }
  entrerEtape(p, "annonce");
  const evt = p.evenement({ type: "tour_joueur", joueurId });
  annoncerParis(p);
  attendreTele(p, [evt], dureeMs("annonce_joueur"), () => avancerEtape(p));
}

/** Étape suivante du tour du joueur actif (appelée à la fin de l’attente de la télé). */
export function avancerEtape(p: Partie): void {
  switch (p.s.etape) {
    case "annonce":
      entrerChoix(p);
      break;
    case "choix":
      jouerAuto(p);
      break;
    case "de":
      reglerParis(p);
      commencerDeplacement(p);
      break;
    case "deplacement":
      suiteCourse(p);
      break;
    case "route":
    case "blink":
      continuerDeplacement(p);
      break;
    case "station":
      reprendreCourse(p);
      break;
    case "attraction":
      suiteAttraction(p, actif(p));
      break;
    case "case":
      apresCase(p);
      break;
    case "duel":
      entrerFin(p);
      break;
    case "fin":
      prochainJoueurDuTour(p);
      break;
    case null:
      break;
  }
}

/** Choix par défaut de l’étape en cours (délai écoulé, ou joueur absent). */
export function jouerAuto(p: Partie): void {
  const j = actif(p);
  switch (p.s.etape) {
    case "choix":
      if (j.tour.de === null && !j.tour.lancerDemande) lancerDeTour(p, j);
      break;
    case "route":
      choisirRoute(p, j, routeParDefaut(p, j));
      break;
    case "station":
      fermerStationJoueur(p, j);
      break;
    case "attraction":
      repondreAttraction(p, j, "passer");
      break;
    case "duel":
      jouerDuelAuto(p);
      break;
    default:
      break;
  }
}

/**
 * Après une déconnexion ou un retour du joueur actif : recalcule le délai de l’étape qui l’attend. Le retour (ou une
 * seconde connexion du même appareil) reprend l’échéance d’origine de l’étape, sans la rallonger.
 */
export function reevaluerTourJoueur(p: Partie): void {
  const s = p.s;
  if (s.phase === "tour_joueur" && s.etape === "duel" && s.duel?.ouvert) {
    p.annulerMinuteurs();
    planifierDuel(p);
    p.bots.planifierEtape();
    return;
  }
  if (s.phase === "tour_joueur" && s.etape === "choix" && actif(p).tour.lancerDemande) return verifierAttenteParis(p);
  if (s.phase !== "tour_joueur" || p.attenteTele || !s.etape || !ETAPES_ATTENTE.includes(s.etape)) return;
  const j = actif(p);
  p.annulerMinuteurs();
  // Sans échéance connue (ne devrait pas arriver), l’étape repart avec son délai normal.
  if (p.echeanceEtapeA === null) attendreJoueur(p, j, delaiEtape(s.etape));
  else planifierAttenteJoueur(p, j);
  // La fenêtre de la Station suit le nouveau minuteur.
  if (s.etape === "station" && s.station?.ouverte) s.station.fenetreFinA = s.phaseFinA;
  p.bots.planifierEtape();
}

// ---------- 2. Choix : objets puis dé ----------

function entrerChoix(p: Partie): void {
  entrerEtape(p, "choix");
  ouvrirParis(p);
  attendreJoueur(p, actif(p), dureeMs("choix_max"));
  p.bots.planifierEtape();
}

/** Le dé frappé attend les derniers paris. Appelé à chaque pari, passe ou départ : le dé part dès que plus personne n’est attendu. */
export function verifierAttenteParis(p: Partie): void {
  if (p.s.phase !== "tour_joueur" || p.s.etape !== "choix") return;
  const j = actif(p);
  if (!j.tour.lancerDemande || j.tour.de !== null) return;
  p.annulerMinuteurs();
  const attente = attenteParisMs(p);
  if (attente > 0) p.minuterPhase(attente, () => jeterLeDe(p, j));
  else jeterLeDe(p, j);
}

/** Lance le dé du tour (après les objets) : valeur finale = dé choisi ou tiré, + second dé, puis Ancre. */
export function lancerDeTour(p: Partie, j: JoueurEtat): void {
  const s = p.s;
  if (s.phase !== "tour_joueur" || s.joueurActifId !== j.id) throw new ErreurJeu("pas_ton_tour", "Ce n’est pas ton tour.");
  if (s.etape !== "choix") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de lancer le dé.");
  if (j.tour.de !== null || j.tour.lancerDemande) throw new ErreurJeu("de_deja_lance", "Tu as déjà lancé ton dé.");
  j.tour.ciblePendante = null;
  if (attenteParisMs(p) === 0) return jeterLeDe(p, j);
  j.tour.lancerDemande = true;
  p.signaler();
  verifierAttenteParis(p);
}

function jeterLeDe(p: Partie, j: JoueurEtat): void {
  const s = p.s;
  const faces = p.reglages.des.faces;
  const m = j.tour.modif;
  const tire = p.rng.entier(1, faces);
  j.tour.de = tire;
  // Événements : « Un dé pour tous » remplace le dé tiré (un Dé choisi y échappe), « Vent dans le dos » en ajoute un.
  const valeurs = [m.deChoisi ?? deCommun(p) ?? tire];
  if (m.deDouble) valeurs.push(p.rng.entier(1, faces));
  if (aUnSecondDe(p, j)) valeurs.push(p.rng.entier(1, faces));
  let total = valeurs.reduce((a, b) => a + b, 0);
  if (m.ancre) {
    total = Math.max(1, Math.ceil(total / 2));
    m.ancre = false;
  }
  j.tour.deFinal = total;
  j.tour.valeursDe = valeurs;
  const paris = fermerParis(p, m.deChoisi !== null);
  const objets = [...j.tour.evenementsChoix];
  entrerEtape(p, "de");
  const evt = p.evenement({ type: "de", joueurId: j.id, valeurs, total, ...(paris ? { paris } : {}) });
  s.pasRestants = total;
  attendreTele(p, [...objets, evt], dureeMs("de") + objets.length * dureeMs("effet_case"), () => avancerEtape(p));
}

// ---------- 4. Déplacement, embranchements, Blink, péages ----------

/** Départ du déplacement : un pion qui démarre sur le Blink avec assez de pièces le prend avant de bouger. */
function commencerDeplacement(p: Partie): void {
  const j = actif(p);
  if (j.position && j.position === p.s.caseBlink && peutAcheterBlink(p, j)) {
    // Premier Blink de la partie : sa notion se lit avant la cérémonie.
    if (presenterNotionSiNouvelle(p, "blink") > 0) attendreTele(p, [], 0, () => prendreBlink(p));
    else prendreBlink(p);
    return;
  }
  continuerDeplacement(p);
}

/**
 * Fait avancer le pion jusqu’à la prochaine pause (embranchement, Blink, Station, attraction) ou jusqu’à l’arrivée.
 * Les sauts sont émis d’un bloc (`pas`) ; la télé les joue case par case (`saut_case`) puis répond `fini`.
 */
export function continuerDeplacement(p: Partie): void {
  const s = p.s;
  entrerEtape(p, "deplacement");
  const j = actif(p);
  j.tour.pause = null;
  const debut = s.compteurEvenements;
  let sauts = 0;
  let effetsMs = 0; // vol de vaisseau, colis, péage : plus longs qu’un saut, la télé a le temps de les montrer
  while ((s.pasRestants ?? 0) > 0 && j.position) {
    const options = sortiesPour(p, j);
    if (options.length === 0) {
      s.pasRestants = 0; // cul-de-sac : le pion s’arrête
      break;
    }
    // Une route choisie se prend sans rien payer : le Tournesol, lui, a déjà été réglé au moment du choix.
    const libres = options.filter((o) => o.prix === undefined);
    const prise = options.length === 1 ? libres[0] : libres.find((o) => o.suivante === j.tour.routeChoisie);
    if (!prise) {
      if (options.some((o) => o.prix !== undefined)) presenterNotionSiNouvelle(p, "tournesol");
      j.tour.pause = "route";
      break;
    }
    const { suivante } = prise;
    j.tour.routeChoisie = null;
    const depuis: IdCase = j.position;
    // Une entrée sur une navette = une navette empruntée.
    if (p.graphe.navetteDuPas(depuis, suivante) !== null) j.stats.navettes += 1;
    if (p.graphe.estVol(depuis, suivante)) effetsMs += dureeMs("vol_navette") - dureeMs("saut_case");
    j.position = suivante;
    j.tour.adeplace = true;
    s.pasRestants = (s.pasRestants ?? 1) - 1;
    sauts += 1;
    p.evenement({ type: "pas", joueurId: j.id, de: depuis, vers: suivante, restants: s.pasRestants });
    const colisMs = ramasserColis(p, j, suivante); // événement « Colis perdu » : ramassé en passant
    if (colisMs > 0) effetsMs += colisMs + dureeMs("effet_case");
    if (suivante === s.caseBlink) {
      presenterNotionSiNouvelle(p, "blink"); // premier passage sur le Blink (une notion par lot d’événements)
      if (s.pasRestants === 0) j.tour.arriveSurBlink = true;
      if (peutAcheterBlink(p, j)) {
        j.tour.pause = "blink";
        j.tour.peageDu = suivante; // l’achat passe avant le péage d’une Pousse
        break;
      }
    }
    effetsMs += payerPeage(p, j, suivante);
    // Un joueur absent n’achète rien : il ne s’arrête pas pour rien. À l’arrivée, `finDeplacement` s’en charge.
    if (s.pasRestants > 0 && !estAbsent(j)) {
      if (halteStation(p, j, suivante)) j.tour.pause = "station";
      else if (halteAttraction(p, j, suivante)) j.tour.pause = "attraction";
      if (j.tour.pause) break;
    }
  }
  const ids = p.idsDepuis(debut);
  if (ids.length === 0) suiteCourse(p);
  else attendreTele(p, ids, sauts * dureeMs("saut_case") + effetsMs, () => avancerEtape(p));
}

/** Fin d’une course : la pause prévue (embranchement, Blink, Station, attraction) ou l’arrivée. */
function suiteCourse(p: Partie): void {
  const j = actif(p);
  const pause = j.tour.pause;
  j.tour.pause = null;
  if (pause === "route") entrerRoute(p);
  else if (pause === "blink") prendreBlink(p);
  else if (pause === "station") entrerStation(p);
  else if (pause === "attraction") visiterAttraction(p);
  else finDeplacement(p);
}

function entrerRoute(p: Partie): void {
  const j = actif(p);
  entrerEtape(p, "route");
  const choix = calculerChoixRoute(p, j);
  if (choix.length <= 1) {
    // Pas de vrai choix (culs-de-sac) : on prend la seule suite possible.
    j.tour.routeChoisie = choix[0]?.suivante ?? sortiesPour(p, j)[0]?.suivante ?? null;
    j.tour.routes = [];
    continuerDeplacement(p);
    return;
  }
  j.tour.routes = choix;
  attendreJoueur(p, j, dureeMs("route_max"));
  p.bots.planifierEtape();
}

/**
 * Passage sur le Blink avec de quoi le payer : le joueur le prend d’office, sans question (Rocma, 22/12/2026). La télé joue
 * la cérémonie pendant l’étape « blink », puis le pion finit ses pas. Une Pousse sur la même case se paie après.
 */
function prendreBlink(p: Partie): void {
  entrerEtape(p, "blink");
  const j = actif(p);
  const avant = p.s.compteurEvenements;
  acheterBlink(p, j);
  const peageMs = j.tour.peageDu ? payerPeage(p, j, j.tour.peageDu) : 0;
  j.tour.peageDu = null;
  p.signaler();
  attendreTele(p, p.idsDepuis(avant), dureeMs("achat_blink") + dureeMs("blink_deplace") + peageMs, () => avancerEtape(p));
}

/** Arrivée : la Station ou l’attraction passe avant l’effet de case, sauf si le joueur l’a déjà visitée ce tour-ci. */
function finDeplacement(p: Partie): void {
  const j = actif(p);
  if (j.position && j.tour.adeplace) {
    if (!j.tour.presentStation && p.graphe.type(j.position) === "boutique") return entrerStation(p);
    if (!estAbsent(j) && attractionAVisiter(p, j, j.position)) return visiterAttraction(p);
  }
  entrerCase(p);
}

// ---------- 4 bis. Attraction (attraction-moteur.ts) ----------

function visiterAttraction(p: Partie): void {
  const j = actif(p);
  const m = j.position ? attractionAVisiter(p, j, j.position) : null;
  if (m) entrerAttraction(p, j, m);
  else reprendreCourse(p);
}

// ---------- 4 ter. Station ----------

function entrerStation(p: Partie): void {
  const j = actif(p);
  entrerEtape(p, "station");
  const avant = p.s.compteurEvenements;
  // Le module de case ouvre la Station pour ce joueur (offre commune de la manche) et annonce son arrivée.
  REGISTRE_CASES.get("boutique")?.resoudre({ api: p.api, joueur: j, caseId: j.position as IdCase });
  // Première visite à la Station : la notion se lit (y compris sans rien à acheter).
  presenterNotionSiNouvelle(p, "station");
  // Rien à acheter (0 pièce, inventaire plein, stock épuisé) : pas de fenêtre de 8 s pour rien.
  if (!peutAcheterStation(p, j)) {
    j.tour.stationFerme = true;
    p.evenement({ type: "message", texte: "Rien à ta portée pour l’instant." });
    p.signaler();
    finStation(p, avant);
    return;
  }
  const ouvrir = (): void => {
    ouvrirFenetreStation(p);
    attendreJoueur(p, j, dureeMs("achat_max"));
    p.bots.planifierEtape();
  };
  // Une notion à lire : la fenêtre d’achat ne s’ouvre qu’après sa lecture sur la télé.
  if (p.notionLot) attendreTele(p, p.idsDepuis(avant), 0, ouvrir);
  else ouvrir();
}

/** La fenêtre de la Station est fermée et réglée : la télé joue les achats, puis le pion repart ou la case s’applique. */
export function finStation(p: Partie, avant: number): void {
  p.annulerMinuteurs();
  const ids = p.idsDepuis(avant);
  if (ids.length > 0) attendreTele(p, ids, dureeMs("effet_case"), () => avancerEtape(p));
  else reprendreCourse(p);
}

/** Après la Station ou une attraction : le pion finit ses pas s’il ne faisait que passer, sinon sa case d’arrivée. */
export function reprendreCourse(p: Partie): void {
  if ((p.s.pasRestants ?? 0) > 0) continuerDeplacement(p);
  else entrerCase(p);
}

// ---------- 5. Case d’arrivée, 6. Duel, 7. Fin ----------

function entrerCase(p: Partie): void {
  const j = actif(p);
  entrerEtape(p, "case");
  p.s.pasRestants = null;
  const avant = p.s.compteurEvenements;
  resoudreCaseJoueur(p, j);
  const evts = p.evenementsDepuis(avant);
  if (evts.length === 0) {
    apresCase(p);
    return;
  }
  const scenes = evts.reduce((t, e) => t + (e.type === "scene" ? e.dureeMs : 0), 0);
  attendreTele(
    p,
    evts.map((e) => e.id),
    dureeMs(evts.some((e) => e.type === "citerne_videe") ? "citerne_videe" : "effet_case") + scenes,
    () => avancerEtape(p),
  );
}

/** Un pion qui finit son lancer sur une case occupée défie l’occupant, après l’effet de la case. */
function apresCase(p: Partie): void {
  const j = actif(p);
  const adversaire = adversaireDuel(p, j);
  if (adversaire) entrerDuel(p, j, adversaire);
  else entrerFin(p);
}

function entrerFin(p: Partie): void {
  entrerEtape(p, "fin");
  attendreTele(p, [], dureeMs("fin_joueur"), () => avancerEtape(p));
}
