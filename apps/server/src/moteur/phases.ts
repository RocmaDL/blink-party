// Machine à états : entrée dans chaque phase (game-design/01-boucle-de-tour.md). `aller` sauvegarde l’état d’avant
// l’entrée ; `entrerPhase` fait le travail de la phase. Une reprise après redémarrage rejoue donc l’entrée.
import { navetteOuverteAuTour } from "@blink/shared";
import { finBlink, ouvrirBlink, verifierFermetureBlink } from "./blink-moteur.js";
import { entrerBonusFin, entrerPodium } from "./fin-moteur.js";
import { entrerMiniJeu } from "./mini-jeu-moteur.js";
import { calculerDes, finObjetsDe, resoudreObjets, verifierFermetureObjetsDe } from "./objets-moteur.js";
import type { Partie } from "./partie.js";
import { entrerRecompenses } from "./recompenses.js";
import { resoudreCases } from "./resolution-moteur.js";
import { aUnChoixDeRoute, calculerRoutes, deplacerPions, finRoute, verifierFermetureRoute } from "./route-moteur.js";
import { fermerStation, tirerOffre, verifierFermetureStation } from "./station-moteur.js";
import { nouveauTourJoueur } from "./partie.js";

export function entrerPhase(p: Partie): void {
  switch (p.s.phase) {
    case "lobby":
      break;
    case "annonce":
      entrerAnnonce(p);
      break;
    case "objets_de":
      entrerObjetsDe(p);
      break;
    case "revelation":
      entrerRevelation(p);
      break;
    case "route":
      p.minuterPhase(p.durees.routeMs, () => finRoute(p));
      break;
    case "deplacement":
      entrerDeplacement(p);
      break;
    case "blink":
      ouvrirBlink(p);
      break;
    case "resolution":
      entrerResolution(p);
      break;
    case "station":
      entrerStation(p);
      break;
    case "transition_mini_jeu":
      p.minuterPhase(p.durees.transitionMiniJeuMs, () => p.aller("mini_jeu"));
      break;
    case "mini_jeu":
      entrerMiniJeu(p);
      break;
    case "recompenses":
      entrerRecompenses(p);
      break;
    case "bonus_fin":
      entrerBonusFin(p);
      break;
    case "podium":
      entrerPodium(p);
      break;
  }
  p.bots.planifierPhase();
}

/** Après une déconnexion : une phase qui attendait un absent peut se fermer plus tôt. */
export function reevaluerFermetures(p: Partie): void {
  switch (p.s.phase) {
    case "objets_de":
      verifierFermetureObjetsDe(p);
      break;
    case "route":
      verifierFermetureRoute(p);
      break;
    case "blink":
      verifierFermetureBlink(p);
      break;
    case "resolution":
    case "station":
      verifierFermetureStation(p);
      break;
    default:
      break;
  }
}

// ---------- 1. Annonce ----------

function entrerAnnonce(p: Partie): void {
  const s = p.s;
  s.tour += 1;
  s.scenesCeTour = 0;
  s.blinkAchete = false;
  s.blinkEnvole = false;
  s.station = null;
  s.miniJeu = null;
  s.recompenses = null;
  s.sousPhase = null;
  for (const j of s.joueurs) {
    j.tour = nouveauTourJoueur();
    // Arrivée en retard : le joueur entre en jeu au début du tour suivant celui de son arrivée.
    if (!j.retire && j.premierTourJeu === s.tour && !j.position) j.position = p.graphe.ids[0] ?? null;
  }
  s.tirage = Object.fromEntries(s.joueurs.map((j) => [j.id, p.rng.suivant()]));
  s.ordrePriorite = p.calculerOrdrePriorite();
  calculerRattrapage(p);
  s.offreTour = tirerOffre(p);
  p.evenement({ type: "message", texte: `Tour ${s.tour} sur ${s.toursTotal} : la navette ${navetteOuverteAuTour(s.tour)} est ouverte.` });
  for (const id of s.enRattrapage) {
    const j = p.joueur(id);
    p.evenement({
      type: "rattrapage",
      joueurId: id,
      description: `${j.pseudo} est en rattrapage : −30 % à la Station et +${p.reglages.rattrapage.prime_mini_jeu} pièces au mini-jeu.`,
    });
  }
  p.minuterPhase(p.durees.annonceMs(p.actifs().length), () => p.aller("objets_de"));
}

/** Rattrapage : les ⌈N/4⌉ derniers, seulement si l’écart entre le premier et le dernier est d’au moins 1 Blink. */
function calculerRattrapage(p: Partie): void {
  const s = p.s;
  const classement = p.classement().filter((j) => p.estActif(j));
  const premier = classement[0];
  const dernier = classement[classement.length - 1];
  const r = p.reglages.rattrapage;
  s.rattrapageActif = !!(r.actif && p.rattrapagePermis && premier && dernier && premier.blinks - dernier.blinks >= r.condition_ecart_blinks);
  s.enRattrapage = s.rattrapageActif ? classement.slice(-Math.ceil(classement.length / 4)).map((j) => j.id) : [];
}

// ---------- 2. Objets et dé ----------

function entrerObjetsDe(p: Partie): void {
  p.s.fenetreObjetsFinA = p.horloge.maintenant() + p.durees.fenetreObjetsSeulsMs;
  p.minuterPhase(p.durees.fenetreObjetsDeMs, () => finObjetsDe(p));
  // À 10 s, les objets ne sont plus utilisables : les téléphones doivent le savoir.
  p.planifier(p.durees.fenetreObjetsSeulsMs, () => {
    p.signaler();
    verifierFermetureObjetsDe(p);
  });
}

// ---------- 3. Révélation ----------

function entrerRevelation(p: Partie): void {
  resoudreObjets(p);
  calculerDes(p);
  p.minuterPhase(p.durees.revelationMs(p.actifs().length), () => {
    calculerRoutes(p);
    // Pas de phase « route » si personne n’a de choix à faire.
    if (p.actifs().some(aUnChoixDeRoute)) p.aller("route");
    else p.aller("deplacement");
  });
}

// ---------- 5. Déplacement ----------

function entrerDeplacement(p: Partie): void {
  const plusLong = deplacerPions(p);
  p.minuterPhase(p.durees.deplacementMs(p.actifs().length, plusLong), () => {
    if (p.actifs().some((j) => j.tour.acheteurBlink)) p.aller("blink");
    else p.aller("resolution");
  });
}

// ---------- 7-8. Résolution et Station ----------

function entrerResolution(p: Partie): void {
  resoudreCases(p);
  const recap = p.durees.recapMs(p.actifs().length, p.s.scenesCeTour);
  p.minuterPhase(recap, () => {
    if (p.s.station?.ouverte) p.aller("station");
    else p.aller("transition_mini_jeu");
  });
  verifierFermetureStation(p);
}

function entrerStation(p: Partie): void {
  const station = p.s.station;
  if (!station?.ouverte) {
    p.aller("transition_mini_jeu");
    return;
  }
  const restant = Math.min(p.durees.stationMs, Math.max(3000, (station.fenetreFinA ?? 0) - p.horloge.maintenant()));
  p.minuterPhase(restant, () => {
    fermerStation(p); // passe à la suite lui-même si la phase « station » attendait cette fermeture
  });
}

export { finBlink };
