// Machine à états : entrée dans chaque phase (spec de la refonte, section 7). `aller` sauvegarde l’état d’avant
// l’entrée ; `entrerPhase` fait le travail de la phase. Une reprise après redémarrage rejoue donc l’entrée
// (le tour d’un joueur recommence à son annonce).
import { dureeMs } from "@blink/shared";
import { annoncerCrepuscule } from "./crepuscule-moteur.js";
import { participeAuDuel } from "./duel-moteur.js";
import { deroulerEvenements, terminerEvenementPasse, verifierReponses } from "./evenements-moteur.js";
import { entrerBonusFin, entrerPodium } from "./fin-moteur.js";
import { entrerMiniJeu } from "./mini-jeu-moteur.js";
import { presenterNotion, presenterNotionSiNouvelle } from "./notions.js";
import { entrerIntroduction, verifierPrets } from "./introduction.js";
import { entrerOrdrePassage, planifierOrdre } from "./ordre-passage.js";
import type { Partie } from "./partie.js";
import { entrerRecompenses } from "./recompenses.js";
import { listeNavettesOuvertes } from "./route-moteur.js";
import { tirerOffre } from "./station-moteur.js";
import { attendreTele } from "./synchro-tele.js";
import { entrerTourJoueur, prochainJoueurDuTour, reevaluerTourJoueur, verifierAttenteParis } from "./tour-joueur.js";
import { tournerAuTour } from "./tournesol-moteur.js";

export function entrerPhase(p: Partie): void {
  switch (p.s.phase) {
    case "lobby":
      break;
    case "introduction":
      entrerIntroduction(p);
      break;
    case "ordre_passage":
      entrerOrdrePassage(p);
      break;
    case "annonce_tour":
      entrerAnnonceTour(p);
      break;
    case "tour_joueur":
      if (p.s.joueurActifId) entrerTourJoueur(p, p.s.joueurActifId);
      else prochainJoueurDuTour(p);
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
}

/**
 * Après la déconnexion ou le retour d’un joueur : si c’est le joueur dont on attend une réponse, le délai de
 * l’étape est recalculé (1,5 s s’il est absent, délai normal à son retour). Un absent ne retient jamais la table.
 */
export function reevaluerFermetures(p: Partie, joueurId?: string): void {
  if (p.s.phase === "introduction") {
    verifierPrets(p);
    return;
  }
  if (p.s.phase === "ordre_passage") {
    if (joueurId === undefined || p.s.ordreAttendus.includes(joueurId)) planifierOrdre(p);
    return;
  }
  if (p.s.phase === "annonce_tour") {
    verifierReponses(p); // événement à choix : un absent n’est plus attendu
    return;
  }
  // Un duel attend deux joueurs : le défié compte autant que le joueur actif.
  if (p.s.phase === "tour_joueur" && (joueurId === undefined || joueurId === p.s.joueurActifId || participeAuDuel(p, joueurId))) reevaluerTourJoueur(p);
  else if (p.s.phase === "tour_joueur") verifierAttenteParis(p); // un parieur parti ne retient plus le dé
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
  presenterNotionSiNouvelle(p, "navette"); // première navette annoncée
  for (const id of s.enRattrapage) {
    const j = p.joueur(id);
    p.evenement({
      type: "rattrapage",
      joueurId: id,
      description: `${j.pseudo} est en rattrapage : −30 % à la Station et +${p.reglages.rattrapage.prime_mini_jeu} pièces au mini-jeu.`,
    });
  }
  if (s.enRattrapage.length > 0) presenterNotionSiNouvelle(p, "rattrapage"); // premier rattrapage annoncé
  // Rappel des Blinks filants (lot P3) : à mi-partie, puis deux manches avant la fin. Une seule notion par lot :
  // si une autre a déjà été présentée à cette annonce, le rappel est simplement omis.
  if (toursDeRappelFilants(s.toursTotal).includes(s.tour)) presenterNotion(p, "blinks_filants", { rappel: true });
  // La télé joue le survol du plateau, puis le Crépuscule à son premier tour, puis l’événement du tour s’il y en a un,
  // puis rejoint le premier joueur.
  attendreTele(p, p.idsDepuis(avant), dureeMs("debut_tour"), () => annoncerCrepuscule(p, () => deroulerEvenements(p)));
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
