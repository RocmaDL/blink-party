// Le tour d’un joueur (phase « tour_joueur »), découpé en étapes (spec de la refonte, section 7) :
//   annonce → choix → de → deplacement ⇄ (route | blink | halte → station ou attraction) → [halte → station ou attraction]
//   → case → [duel] → fin → joueur suivant.
// Chaque étape à montrer attend la télé (`attendreTele`, jamais bloquant). Une étape qui attend un joueur n’a pas de délai
// (attente-moteur.ts) : un déconnecté joue seul après `auto_absent` (1,5 s), le Capitaine peut passer pour un endormi.
import { dureeMs, type EtapeTourJoueur, type IdCase } from "@blink/shared";
import { REGISTRE_CASES } from "../cases/index.js";
import { attendreDecision, estAbsent } from "./attente-moteur.js";
import { attractionAVisiter, entrerAttraction, suiteAttraction } from "./attraction-moteur.js";
import { acheterBlink, peutAcheterBlink } from "./blink-moteur.js";
import { finirTourDePlus, rejouerTour, sauterPrisonnier } from "./chaos-moteur.js";
import { adversaireDuel, entrerDuel } from "./duel-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { aUnSecondDe, deCommun, ramasserColis } from "./evenements-effets.js";
import { typeCase } from "./evolution-moteur.js";
import { lieuDeHalte, proposerBlink, proposerHalte } from "./halte-moteur.js";
import type { Partie } from "./partie.js";
import { nouveauTourJoueur } from "./partie.js";
import { passages, presenterNotion } from "./notions.js";
import { reglerParisAvance } from "./paris-avance-moteur.js";
import { annoncerParis, attenteParisMs, fermerParis, ouvrirParis, reglerParis } from "./paris-moteur.js";
import { payerPeage } from "./pousses-moteur.js";
import { calculerChoixRoute, sortiesPour } from "./route-moteur.js";
import { resoudreCaseJoueur } from "./resolution-moteur.js";
import { ouvrirFenetreStation } from "./station-moteur.js";
import { attendreTele } from "./synchro-tele.js";
import type { JoueurEtat } from "./types.js";

function actif(p: Partie): JoueurEtat {
  const id = p.s.joueurActifId;
  if (!id) throw new Error("Aucun joueur actif.");
  return p.joueur(id);
}

export function entrerEtape(p: Partie, etape: EtapeTourJoueur): void {
  p.annulerMinuteurs();
  p.s.etape = etape;
  p.s.phaseFinA = null;
  p.s.blinkPropose = null;
  p.s.halte = null;
  if (etape !== "attraction") p.s.attraction = null;
  if (etape !== "duel") p.s.duel = null;
  p.s.notionEnCours = null; // une notion ne dure que le temps de l’étape où elle est présentée
  p.signaler();
}

// ---------- Enchaînement des joueurs ----------

/** Passe au joueur suivant de l’ordre de passage, ou au mini-jeu quand tous ont joué. */
export function prochainJoueurDuTour(p: Partie): void {
  const s = p.s;
  finirTourDePlus(p);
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
  }
  entrerEtape(p, "annonce");
  if (sauterPrisonnier(p, j, () => prochainJoueurDuTour(p))) return; // case Chaos « Prison »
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
    case "de":
      reglerParisAvance(p);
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
      suiteAttraction(p);
      break;
    case "case":
      apresCase(p);
      break;
    case "duel":
      entrerFin(p);
      break;
    case "fin":
      if (!rejouerTour(p, actif(p))) prochainJoueurDuTour(p);
      break;
    default:
      break; // « choix » et « halte » n’attendent jamais la télé
  }
}

// ---------- 2. Choix : objets puis dé ----------

function entrerChoix(p: Partie): void {
  entrerEtape(p, "choix");
  ouvrirParis(p);
  attendreDecision(p);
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
  const objetsMs = Math.max(0, (j.tour.evenementsChoixFinA ?? 0) - p.horloge.maintenant()); // la télé les joue depuis leur utilisation
  entrerEtape(p, "de");
  const evt = p.evenement({ type: "de", joueurId: j.id, valeurs, total, ...(paris ? { paris } : {}) });
  s.pasRestants = total;
  attendreTele(p, [...objets, evt], dureeMs("de") + objetsMs, () => avancerEtape(p));
}

// ---------- 4. Déplacement, embranchements, Blink, péages ----------

/** Départ du déplacement : un pion qui démarre sur le Blink avec assez de pièces peut l’acheter avant de bouger. */
function commencerDeplacement(p: Partie): void {
  const j = actif(p);
  if (j.position !== p.s.caseBlink || !blinkAProposer(p, j)) return continuerDeplacement(p);
  if (presenterNotion(p, "blink") > 0) attendreTele(p, [], 0, () => proposerBlink(p, j));
  else proposerBlink(p, j);
}

/** Pas les moyens, ou plus personne au téléphone : le pion passe sans question. */
function blinkAProposer(p: Partie, j: JoueurEtat): boolean {
  return peutAcheterBlink(p, j) && !estAbsent(j);
}

/**
 * Fait avancer le pion jusqu’à la prochaine pause (embranchement, Blink, halte) ou jusqu’à l’arrivée.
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
      if (options.some((o) => o.prix !== undefined)) presenterNotion(p, "tournesol");
      else if (options.some((o) => p.graphe.navetteDuPas(j.position as IdCase, o.suivante) !== null)) presenterNotion(p, "navette");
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
      const aProposer = blinkAProposer(p, j);
      if (aProposer || passages(p, "blink") === 0) presenterNotion(p, "blink"); // son rappel pose la question
      if (s.pasRestants === 0) j.tour.arriveSurBlink = true;
      if (aProposer) {
        j.tour.pause = "blink";
        j.tour.peageDu = suivante; // l’achat passe avant le péage d’une Pousse
        break;
      }
    }
    effetsMs += payerPeage(p, j, suivante);
    // Un absent ne fait pas halte. À l’arrivée, `finDeplacement` s’en charge.
    if (s.pasRestants > 0 && !estAbsent(j) && lieuDeHalte(p, j, suivante)) {
      j.tour.pause = "halte";
      break;
    }
  }
  const ids = p.idsDepuis(debut);
  if (ids.length === 0) suiteCourse(p);
  else attendreTele(p, ids, sauts * dureeMs("saut_case") + effetsMs, () => avancerEtape(p));
}

/** Fin d’une course : la pause prévue (embranchement, Blink, halte) ou l’arrivée. */
function suiteCourse(p: Partie): void {
  const j = actif(p);
  const pause = j.tour.pause;
  j.tour.pause = null;
  if (pause === "route") entrerRoute(p);
  else if (pause === "blink") proposerBlink(p, j);
  else if (pause === "halte") faireHalte(p, j);
  else finDeplacement(p);
}

/** Propose le lieu où se trouve le pion ; faux s’il n’y a rien à y faire, ou plus personne pour répondre. */
function proposerLieu(p: Partie, j: JoueurEtat): boolean {
  const lieu = j.position && !estAbsent(j) ? lieuDeHalte(p, j, j.position) : null;
  if (lieu) proposerHalte(p, j, lieu);
  return lieu !== null;
}

function faireHalte(p: Partie, j: JoueurEtat): void {
  if (!proposerLieu(p, j)) continuerDeplacement(p);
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
  attendreDecision(p);
}

/** Il achète le Blink : la télé joue la cérémonie, puis le pion finit ses pas. Une Pousse sur la même case se paie après. */
export function prendreBlink(p: Partie): void {
  entrerEtape(p, "blink");
  const j = actif(p);
  const avant = p.s.compteurEvenements;
  acheterBlink(p, j);
  const peageMs = peageApresBlink(p, j);
  p.signaler();
  attendreTele(p, p.idsDepuis(avant), dureeMs("achat_blink") + dureeMs("blink_deplace") + peageMs, () => avancerEtape(p));
}

/** Il laisse le Blink : le pion repart aussitôt, après le péage s’il y en a un. */
export function laisserBlink(p: Partie): void {
  entrerEtape(p, "blink");
  const avant = p.s.compteurEvenements;
  const peageMs = peageApresBlink(p, actif(p));
  if (peageMs > 0) attendreTele(p, p.idsDepuis(avant), peageMs, () => avancerEtape(p));
  else avancerEtape(p);
}

function peageApresBlink(p: Partie, j: JoueurEtat): number {
  const caseId = j.tour.peageDu;
  j.tour.peageDu = null;
  return caseId ? payerPeage(p, j, caseId) : 0;
}

/** Arrivée : la Station ou l’attraction se propose avant l’effet de case, sauf si le joueur l’a déjà vue ce tour-ci. */
function finDeplacement(p: Partie): void {
  const j = actif(p);
  if (!j.tour.adeplace || !proposerLieu(p, j)) entrerCase(p);
}

// ---------- 4 bis. Station et attraction (attraction-moteur.ts), une fois la halte acceptée ----------

export function entrerLieu(p: Partie, j: JoueurEtat): void {
  const attraction = j.position ? attractionAVisiter(p, j, j.position) : null;
  if (attraction) entrerAttraction(p, j, attraction);
  else entrerStation(p, j);
}

function entrerStation(p: Partie, j: JoueurEtat): void {
  entrerEtape(p, "station");
  const avant = p.s.compteurEvenements;
  // Le module de case ouvre la Station pour ce joueur (offre commune de la manche) et annonce son arrivée.
  REGISTRE_CASES.get("boutique")?.resoudre({ api: p.api, joueur: j, caseId: j.position as IdCase });
  presenterNotion(p, "station");
  const ouvrir = (): void => {
    ouvrirFenetreStation(p);
    attendreDecision(p);
  };
  // Une astuce à lire : la fenêtre d’achat ne s’ouvre qu’après, sur la télé comme au téléphone.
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
  if (rienAPortee(p, j)) p.evenement({ type: "message", texte: "Rien à ta portée pour l’instant." });
  resoudreCaseJoueur(p, j);
  const evts = p.evenementsDepuis(avant);
  if (evts.length === 0) {
    apresCase(p);
    return;
  }
  // Le Chaos joue son alerte avant ses effets : elle s’ajoute au temps prévu, comme une scène.
  const scenes = evts.reduce((t, e) => t + (e.type === "scene" ? e.dureeMs : e.type === "chaos" ? dureeMs("chaos") : 0), 0);
  attendreTele(
    p,
    evts.map((e) => e.id),
    dureeMs(evts.some((e) => e.type === "citerne_videe") ? "citerne_videe" : "effet_case") + scenes,
    () => avancerEtape(p),
  );
}

/** Arrêté pile devant une Station ou une attraction, mais sans pouvoir rien y faire : la table l’apprend, sans question. */
function rienAPortee(p: Partie, j: JoueurEtat): boolean {
  if (!j.position || !j.tour.adeplace || estAbsent(j)) return false;
  return (typeCase(p, j.position) === "boutique" && !j.tour.presentStation) || attractionAVisiter(p, j, j.position) !== null;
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
