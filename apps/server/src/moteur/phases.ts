// Machine à états : entrée dans chaque phase (spec de la refonte, section 7). `aller` sauvegarde l’état d’avant
// l’entrée ; `entrerPhase` fait le travail de la phase. Une reprise après redémarrage rejoue donc l’entrée
// (le tour d’un joueur recommence à son annonce).
import { dureeMs } from "@blink/shared";
import { joueursAttendus, planifierAbsents } from "./attente-moteur.js";
import { oublierChaos } from "./chaos-moteur.js";
import { annoncerCrepuscule } from "./crepuscule-moteur.js";
import { deroulerEvenements, terminerEvenementPasse, verifierReponses } from "./evenements-moteur.js";
import { annoncerNouveautes, estOuverte } from "./evolution-moteur.js";
import { entrerBonusFin, entrerPodium } from "./fin-moteur.js";
import { entrerMiniJeu, preparerMiniJeu } from "./mini-jeu-moteur.js";
import { presenterNotion } from "./notions.js";
import { entrerIntroduction } from "./introduction.js";
import { entrerOrdrePassage } from "./ordre-passage.js";
import { oublierParis, purgerParisAvance } from "./paris-avance-moteur.js";
import type { Partie } from "./partie.js";
import { jouerPresentation } from "./presentation-moteur.js";
import { notionDeLaSerre, serreDesLeDepart } from "./pousses-moteur.js";
import { entrerRecompenses } from "./recompenses.js";
import { listeNavettesOuvertes } from "./route-moteur.js";
import { tirerOffre } from "./station-moteur.js";
import { attendreTele } from "./synchro-tele.js";
import { entrerTourJoueur, prochainJoueurDuTour, verifierAttenteParis } from "./tour-joueur.js";
import { tournerAuTour } from "./tournesol-moteur.js";

export function entrerPhase(p: Partie): void {
  switch (p.s.phase) {
    case "lobby":
      break;
    case "introduction":
      entrerIntroduction(p);
      break;
    case "ordre_passage":
      oublierChaos(p);
      oublierParis(p);
      entrerOrdrePassage(p);
      break;
    case "annonce_tour":
      entrerAnnonceTour(p);
      break;
    case "tour_joueur":
      if (p.s.joueurActifId) entrerTourJoueur(p, p.s.joueurActifId);
      else prochainJoueurDuTour(p);
      purgerParisAvance(p); // les dés qui n’auront pas lieu rendent leurs mises
      break;
    case "transition_mini_jeu":
      purgerParisAvance(p);
      p.minuterPhase(preparerMiniJeu(p), () => p.aller("mini_jeu"));
      break;
    case "mini_jeu":
      entrerMiniJeu(p);
      break;
    case "recompenses":
      entrerRecompenses(p);
      break;
    case "bonus_fin":
      purgerParisAvance(p); // plus aucun dé : tout ce qui reste est rendu, avant le classement
      entrerBonusFin(p);
      break;
    case "podium":
      entrerPodium(p);
      break;
  }
}

/**
 * Après la déconnexion ou le retour d’un joueur : si l’on attend sa décision, il joue seul dans 1,5 s, ou retrouve tout son
 * temps. Un absent ne retient jamais la table.
 */
export function reevaluerFermetures(p: Partie, joueurId?: string): void {
  if (p.s.phase === "annonce_tour") return verifierReponses(p); // événement à choix : un absent n’est plus attendu
  if (joueurId === undefined || joueursAttendus(p).some((j) => j.id === joueurId)) planifierAbsents(p);
  verifierAttenteParis(p); // un parieur parti ne retient plus le dé
}

// ---------- Début de manche ----------

function entrerAnnonceTour(p: Partie): void {
  const s = p.s;
  const avant = s.compteurEvenements;
  // Idempotent : une reprise sur un instantané déjà passé par ici ne compte pas la manche deux fois.
  if (!s.annonceFaite) {
    s.tour += 1;
    s.annonceFaite = true;
  }
  terminerEvenementPasse(p);
  s.scenesCeTour = 0;
  s.blinkAchete = false;
  s.blinkEnvole = false;
  s.station = null;
  s.miniJeu = null;
  s.recompenses = null;
  s.sousPhase = null;
  s.indexJoueurActif = -1;
  s.joueurActifId = null;
  for (const j of s.joueurs) {
    // Plafond de valeur de rattrapage : par manche (Station et prime du mini-jeu).
    j.tour.valeurRattrapage = 0;
    // Arrivée en retard : le joueur entre en jeu au début du tour suivant celui de son arrivée, et passe en dernier.
    if (!j.retire && j.premierTourJeu === s.tour && !j.position) j.position = p.graphe.ids[0] ?? null;
    if (!j.retire && p.estActif(j) && !s.ordre.includes(j.id)) s.ordre.push(j.id);
  }
  s.tirage = Object.fromEntries(s.joueurs.map((j) => [j.id, p.rng.suivant()]));
  s.ordrePriorite = p.calculerOrdrePriorite();
  calculerRattrapage(p);
  s.offreTour = tirerOffre(p);
  p.evenement({ type: "message", texte: `Tour ${s.tour} sur ${s.toursTotal}${annonceNavettes(listeNavettesOuvertes(p))}.` });
  tournerAuTour(p); // montré pendant l’annonce du tour, sans l’allonger
  const nouveautesMs = annoncerNouveautes(p);
  // Avant l’ouverture de la Station, il n’y a pas de remise à annoncer.
  const remise = estOuverte(p, "boutique") ? "−30\u00a0% à la boutique et " : "";
  for (const id of s.enRattrapage) {
    const j = p.joueur(id);
    p.evenement({
      type: "rattrapage",
      joueurId: id,
      description: `${j.pseudo} est en rattrapage : ${remise}+${p.reglages.rattrapage.prime_mini_jeu} pièces au mini-jeu.`,
    });
  }
  // Une seule astuce par lot : les Blinks filants, à mi-partie puis à l’avant-dernier tour, passent avant le rattrapage.
  if (toursDeRappelFilants(s.toursTotal).includes(s.tour)) presenterNotion(p, "blinks_filants");
  else if (s.enRattrapage.length > 0 && remise) presenterNotion(p, "rattrapage");
  else if (serreDesLeDepart(p)) presenterNotion(p, notionDeLaSerre(p));
  // Des navettes ouvertes dès le départ, à Port-Brume : aucune nouveauté ne les annoncera non plus.
  else if (s.tour === 1 && p.reglages.evolution.actif && listeNavettesOuvertes(p).length > 0) presenterNotion(p, "navette");
  // La télé joue le survol du plateau et les nouveautés, puis le Crépuscule à son premier tour, puis l’événement du tour s’il
  // y en a un, puis rejoint le premier joueur.
  attendreTele(p, p.idsDepuis(avant), dureeMs("debut_tour") + nouveautesMs, () => annoncerCrepuscule(p, () => montrerObjets(p)));
}

/** La Station vient d’ouvrir : le film des objets, une seule fois, puis la suite de l’annonce. */
function montrerObjets(p: Partie): void {
  if (p.reglages.evolution.actif && estOuverte(p, "boutique")) jouerPresentation(p, "objets", () => deroulerEvenements(p));
  else deroulerEvenements(p);
}

/** Fin de l’annonce du tour. La télé (Godot) relit le tour et la première navette au début de ce texte. */
export function annonceNavettes(ouvertes: number[]): string {
  const [premiere, ...autres] = ouvertes;
  if (premiere === undefined) return "";
  const suite = autres.length === 0 ? "" : autres.length === 1 ? `, la navette ${autres[0]} aussi` : `, les navettes ${autres.join(" et ")} aussi`;
  return ` : la navette ${premiere} est ouverte${suite}`;
}

/** Tours où la télé rappelle les Blinks filants : la mi-partie (après la moitié des tours) et l’avant-dernier tour. */
export function toursDeRappelFilants(toursTotal: number): number[] {
  if (toursTotal < 3) return [];
  return [...new Set([Math.floor(toursTotal / 2) + 1, toursTotal - 1])];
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
