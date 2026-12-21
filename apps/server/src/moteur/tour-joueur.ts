// Le tour d’un joueur (phase « tour_joueur »), découpé en étapes (spec de la refonte, section 7) :
//   annonce → choix → de → deplacement ⇄ (route | blink) → [station] → case → fin → joueur suivant.
// Chaque étape à montrer attend la télé (`attendreTele`, jamais bloquant) ; chaque étape qui attend un joueur a un
// délai (20 s, 8 s) puis joue le choix par défaut. Un joueur déconnecté joue seul après `auto_absent` (1,5 s).
import { dureeMs, type EtapeTourJoueur, type IdCase } from "@blink/shared";
import { REGISTRE_CASES } from "../cases/index.js";
import { acheterBlink, peutAcheterBlink, validerReponseBlink } from "./blink-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import { nouveauTourJoueur } from "./partie.js";
import { calculerChoixRoute, choisirRoute, navettesOuvertes, routeParDefaut, sensDe } from "./route-moteur.js";
import { BLINK_ACHAT_SANS_REPONSE } from "./reglages.js";
import { presenterNotionSiNouvelle } from "./notions.js";
import { resoudreCaseJoueur } from "./resolution-moteur.js";
import { fermerStationJoueur, ouvrirFenetreStation, peutAcheterStation } from "./station-moteur.js";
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

const ETAPES_ATTENTE: EtapeTourJoueur[] = ["choix", "route", "blink", "station"];

function entrerEtape(p: Partie, etape: EtapeTourJoueur): void {
  p.annulerMinuteurs();
  p.echeanceEtapeA = null;
  p.s.etape = etape;
  p.s.phaseFinA = null;
  p.s.notionEnCours = null; // une notion ne dure que le temps de l’étape où elle est présentée
  p.signaler();
}

/**
 * Étape qui attend le joueur : délai normal, ou 1,5 s s’il est absent ; puis choix par défaut. L’échéance normale
 * (`echeanceEtapeA`) est retenue pour toute l’étape : un retour du joueur ne la rallonge jamais.
 */
function attendreJoueur(p: Partie, j: JoueurEtat, delaiMs: number): void {
  p.echeanceEtapeA = p.horloge.maintenant() + delaiMs;
  planifierAttenteJoueur(p, j);
}

/** (Re)programme l’attente de l’étape : 1,5 s si le joueur est absent, sinon ce qui reste jusqu’à l’échéance. */
function planifierAttenteJoueur(p: Partie, j: JoueurEtat): void {
  const restant = Math.max(0, (p.echeanceEtapeA ?? p.horloge.maintenant()) - p.horloge.maintenant());
  p.minuterPhase(estAbsent(j) ? Math.min(dureeMs("auto_absent"), restant) : restant, () => jouerAuto(p));
}

function delaiEtape(etape: EtapeTourJoueur): number {
  return etape === "choix" ? dureeMs("choix_max") : etape === "route" ? dureeMs("route_max") : dureeMs("achat_max");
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
      entrerCase(p);
      break;
    case "case":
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
      if (j.tour.de === null) lancerDeTour(p, j);
      break;
    case "route":
      choisirRoute(p, j, routeParDefaut(p, j));
      break;
    case "blink":
      repondreBlink(p, j, BLINK_ACHAT_SANS_REPONSE === "acheter"); // réglage : voir `reglages.ts`
      break;
    case "station":
      fermerStationJoueur(p, j);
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
  attendreJoueur(p, actif(p), dureeMs("choix_max"));
  p.bots.planifierEtape();
}

/** Lance le dé du tour (après les objets) : valeur finale = dé choisi ou tiré, + second dé, puis Ancre. */
export function lancerDeTour(p: Partie, j: JoueurEtat): void {
  const s = p.s;
  if (s.phase !== "tour_joueur" || s.joueurActifId !== j.id) throw new ErreurJeu("pas_ton_tour", "Ce n’est pas ton tour.");
  if (s.etape !== "choix") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de lancer le dé.");
  if (j.tour.de !== null) throw new ErreurJeu("de_deja_lance", "Tu as déjà lancé ton dé.");
  const faces = p.reglages.des.faces;
  const m = j.tour.modif;
  const tire = p.rng.entier(1, faces);
  j.tour.de = tire;
  j.tour.ciblePendante = null;
  const valeurs = [m.deChoisi ?? tire];
  if (m.deDouble) valeurs.push(p.rng.entier(1, faces));
  let total = valeurs.reduce((a, b) => a + b, 0);
  if (m.ancre) {
    total = Math.max(1, Math.ceil(total / 2));
    m.ancre = false;
  }
  j.tour.deFinal = total;
  j.tour.valeursDe = valeurs;
  const objets = [...j.tour.evenementsChoix];
  entrerEtape(p, "de");
  const evt = p.evenement({ type: "de", joueurId: j.id, valeurs, total });
  s.pasRestants = total;
  attendreTele(p, [...objets, evt], dureeMs("de") + objets.length * dureeMs("effet_case"), () => avancerEtape(p));
}

// ---------- 4. Déplacement, embranchements, Blink ----------

/** Départ du déplacement : un pion qui démarre sur le Blink avec assez de pièces peut l’acheter avant de bouger. */
function commencerDeplacement(p: Partie): void {
  const j = actif(p);
  if (j.position && j.position === p.s.caseBlink && peutAcheterBlink(p, j)) {
    // Première proposition d’achat : la notion du Blink se lit avant d’ouvrir la réponse du joueur.
    if (presenterNotionSiNouvelle(p, "blink") > 0) attendreTele(p, [], 0, () => proposerBlink(p));
    else proposerBlink(p);
    return;
  }
  continuerDeplacement(p);
}

/**
 * Fait avancer le pion jusqu’à la prochaine pause (embranchement, proposition du Blink) ou jusqu’à l’arrivée.
 * Les sauts sont émis d’un bloc (`pas`) ; la télé les joue case par case (0,45 s) puis répond `fini`.
 */
export function continuerDeplacement(p: Partie): void {
  const s = p.s;
  entrerEtape(p, "deplacement");
  const j = actif(p);
  j.tour.pause = null;
  const sens = sensDe(j);
  const ouvertes = navettesOuvertes(p, j);
  const ids: string[] = [];
  while ((s.pasRestants ?? 0) > 0 && j.position) {
    const options = p.graphe.suivantsOuverts(j.position, sens, ouvertes);
    if (options.length === 0) {
      s.pasRestants = 0; // cul-de-sac : le pion s’arrête
      break;
    }
    let suivante: IdCase = options[0] as IdCase;
    if (options.length > 1) {
      const choisie = j.tour.routeChoisie;
      if (choisie && options.includes(choisie)) suivante = choisie;
      else {
        j.tour.pause = "route";
        break;
      }
    }
    j.tour.routeChoisie = null;
    const depuis: IdCase = j.position;
    // Une entrée sur une navette = une navette empruntée.
    if (p.graphe.navetteDeCase(suivante) !== null && p.graphe.navetteDeCase(depuis) === null) j.stats.navettes += 1;
    j.position = suivante;
    j.tour.adeplace = true;
    s.pasRestants = (s.pasRestants ?? 1) - 1;
    ids.push(p.evenement({ type: "pas", joueurId: j.id, de: depuis, vers: suivante, restants: s.pasRestants }));
    if (suivante === s.caseBlink) {
      presenterNotionSiNouvelle(p, "blink"); // premier passage sur le Blink (une notion par lot d’événements)
      if (s.pasRestants === 0) j.tour.arriveSurBlink = true;
      if (peutAcheterBlink(p, j)) {
        j.tour.pause = "blink";
        break;
      }
    }
  }
  if (ids.length === 0) suiteCourse(p);
  else attendreTele(p, ids, ids.length * dureeMs("saut_case"), () => avancerEtape(p));
}

/** Fin d’une course : la pause prévue (embranchement, Blink) ou l’arrivée. */
function suiteCourse(p: Partie): void {
  const j = actif(p);
  const pause = j.tour.pause;
  j.tour.pause = null;
  if (pause === "route") entrerRoute(p);
  else if (pause === "blink") proposerBlink(p);
  else finDeplacement(p);
}

function entrerRoute(p: Partie): void {
  const j = actif(p);
  entrerEtape(p, "route");
  const choix = calculerChoixRoute(p, j);
  if (choix.length <= 1) {
    // Pas de vrai choix (culs-de-sac) : on prend la seule suite possible.
    const options = j.position ? p.graphe.suivantsOuverts(j.position, sensDe(j), navettesOuvertes(p, j)) : [];
    j.tour.routeChoisie = choix[0]?.suivante ?? options[0] ?? null;
    j.tour.routes = [];
    continuerDeplacement(p);
    return;
  }
  j.tour.routes = choix;
  attendreJoueur(p, j, dureeMs("route_max"));
  p.bots.planifierEtape();
}

function proposerBlink(p: Partie): void {
  const j = actif(p);
  entrerEtape(p, "blink");
  j.tour.acheteurBlink = true;
  attendreJoueur(p, j, dureeMs("achat_max"));
  p.bots.planifierEtape();
}

/** Réponse à la proposition du Blink : achat (le Blink change de place tout de suite) ou refus. */
export function repondreBlink(p: Partie, j: JoueurEtat, accepte: boolean): void {
  validerReponseBlink(p, j);
  const avant = p.s.compteurEvenements;
  if (accepte) acheterBlink(p, j);
  else j.tour.reponseBlink = false;
  p.annulerMinuteurs();
  p.signaler();
  const ids = p.idsDepuis(avant);
  if (ids.length > 0) attendreTele(p, ids, dureeMs("effet_case"), () => avancerEtape(p));
  else continuerDeplacement(p);
}

/** Arrivée : la Station (arrêt sur la case) a sa fenêtre d’achat avant l’effet de case. */
function finDeplacement(p: Partie): void {
  const j = actif(p);
  if (j.position && j.tour.adeplace && p.graphe.type(j.position) === "boutique") entrerStation(p);
  else entrerCase(p);
}

// ---------- 4 ter. Station ----------

function entrerStation(p: Partie): void {
  const j = actif(p);
  entrerEtape(p, "station");
  const avant = p.s.compteurEvenements;
  // Le module de case ouvre la Station pour ce joueur (offre commune de la manche) et annonce son arrivée.
  REGISTRE_CASES.get("boutique")?.resoudre({ api: p.api, joueur: j, caseId: j.position as IdCase });
  // Premier arrêt à la Station : la notion se lit (y compris sans rien à acheter).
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

/** La fenêtre de la Station est fermée et réglée : la télé joue les achats, puis l’effet de case. */
export function finStation(p: Partie, avant: number): void {
  p.annulerMinuteurs();
  const ids = p.idsDepuis(avant);
  if (ids.length > 0) attendreTele(p, ids, dureeMs("effet_case"), () => avancerEtape(p));
  else entrerCase(p);
}

// ---------- 5. Case d’arrivée, 6. Fin ----------

function entrerCase(p: Partie): void {
  const j = actif(p);
  entrerEtape(p, "case");
  p.s.pasRestants = null;
  const avant = p.s.compteurEvenements;
  resoudreCaseJoueur(p, j);
  const evts = p.evenementsDepuis(avant);
  if (evts.length === 0) {
    entrerFin(p);
    return;
  }
  const scenes = evts.reduce((t, e) => t + (e.type === "scene" ? e.dureeMs : 0), 0);
  attendreTele(
    p,
    evts.map((e) => e.id),
    dureeMs("effet_case") + scenes,
    () => avancerEtape(p),
  );
}

function entrerFin(p: Partie): void {
  entrerEtape(p, "fin");
  attendreTele(p, [], dureeMs("fin_joueur"), () => avancerEtape(p));
}
