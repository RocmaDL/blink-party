// Dépannage d’une partie en cours (outil de secours, outils/secours) : pause, corrections, déblocage, retour à une
// sauvegarde, joueur confié à un bot. Tout passe par la même transaction que les actions des joueurs, jamais au milieu
// d’une résolution. Rien ici n’enfreint une règle : une demande impossible lève une ErreurJeu en français simple.
import { OBJETS, PRESENTATIONS, objetExiste, type IdCase, type IdJoueur, type IdObjet } from "@blink/shared";
import { REGISTRE_MINI_JEUX } from "../mini-jeux/index.js";
import { REGISTRE_OBJETS } from "../objets/index.js";
import { graineAleatoire } from "./alea.js";
import { joueursAttendus, jouerDefaut } from "./attente-moteur.js";
import { attractionPublique } from "./attraction-moteur.js";
import { BLINKS_MAX, placesBlink, prixBlinkJoueur } from "./blink-moteur.js";
import { citerneActive } from "./citerne-moteur.js";
import { attendusDuel } from "./duel-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import type { Minuteur } from "./horloge.js";
import { passerIntroduction } from "./introduction.js";
import { annulerMiniJeu, avancerMiniJeu } from "./mini-jeu-moteur.js";
import type { Partie } from "./partie.js";
import { entrerPhase } from "./phases.js";
import { empechementPousse, poussesActives, poussesParJoueur, tourDePlantation } from "./pousses-moteur.js";
import { finRecompenses } from "./recompenses.js";
import { prochainJoueurDuTour } from "./tour-joueur.js";
import type { EtatMoteur, JoueurEtat } from "./types.js";

/** Une correction rend ou reprend au plus autant de pièces : au-delà, c’est une faute de frappe. */
export const PIECES_PAR_CORRECTION_MAX = 200;
export const MESSAGE_TELE_MAX = 120;
/** Temps d’affichage d’une correction à la télé (temps de jeu : la pause l’arrête). */
const ANNONCE_MS = 9000;

function refus(message: string): ErreurJeu {
  return new ErreurJeu("secours", message);
}

const pluriel = (n: number, mot: string): string => `${n} ${mot}${Math.abs(n) > 1 ? "s" : ""}`;
const liste = (mots: string[]): string => (mots.length < 2 ? (mots[0] ?? "") : `${mots.slice(0, -1).join(", ")} et ${mots.at(-1)}`);
const nomObjet = (o: IdObjet): string => REGISTRE_OBJETS.get(o)?.nom ?? o;
/** Espaces insécables devant les signes doubles : la phrase est lue sur la télé. */
const typo = (t: string): string => t.replace(/ ([:;?!»])/g, "\u00A0$1").replace(/« /g, "«\u00A0");

export function nomJoueur(j: Pick<JoueurEtat, "pseudo" | "arriveeSeq">): string {
  return j.pseudo || `Joueur ${j.arriveeSeq}`;
}

// ---------- Interventions ----------

type InverseIntervention = { correction: DemandeCorrection } | { blink: IdCase } | { plateau: DemandePlateau };

/** Ce que l’outil a changé, avec de quoi le défaire. Gardé en mémoire, comme le journal. */
export interface Intervention {
  numero: number;
  /** Heure de la montre. */
  heure: number;
  texte: string;
  /** Sauvegarde en vigueur : un retour à une sauvegarde plus ancienne efface la correction. */
  sauvegarde: number;
  inverse: InverseIntervention | null;
  annulee: boolean;
}

const interventions = new WeakMap<Partie, Intervention[]>();

export function lireInterventions(p: Partie): Intervention[] {
  return interventions.get(p) ?? [];
}

function noter(p: Partie, texte: string, inverse: Intervention["inverse"] = null): Intervention {
  const l = lireInterventions(p);
  const i: Intervention = { numero: (l.at(-1)?.numero ?? 0) + 1, heure: p.horloge.reelle(), texte, sauvegarde: p.s.numeroSauvegarde ?? 0, inverse, annulee: false };
  interventions.set(p, [...l, i].slice(-50));
  p.journaliser({ a: i.heure, genre: "secours", texte });
  return i;
}

// ---------- Où en est-on ? ----------

const NOMS_PHASES: Record<EtatMoteur["phase"], string> = {
  lobby: "lobby",
  introduction: "introduction",
  ordre_passage: "dé d’ordre de passage",
  annonce_tour: "annonce du tour",
  tour_joueur: "tour d’un joueur",
  transition_mini_jeu: "annonce du mini-jeu",
  mini_jeu: "mini-jeu",
  recompenses: "récompenses",
  bonus_fin: "Blinks filants",
  podium: "podium",
};

const nomMiniJeu = (id: string | undefined): string => (id ? (REGISTRE_MINI_JEUX.get(id)?.declaration.nom.fr ?? id) : "");

function nommerEtape(e: EtatMoteur, debut: boolean): string {
  const actif = e.joueurs.find((j) => j.id === e.joueurActifId);
  if (e.phase === "tour_joueur" && actif) return `tour de ${nomJoueur(actif)}`;
  if (e.phase === "mini_jeu" && !debut && e.miniJeu) return `mini-jeu « ${nomMiniJeu(e.miniJeu.id)} »`;
  return NOMS_PHASES[e.phase];
}

/** Une phrase pour situer un état : « Tour 3 sur 8, début du tour de Lou ». */
export function nommerMoment(e: EtatMoteur, debut = false): string {
  const quoi = nommerEtape(e, debut);
  // La manche n’est comptée qu’à l’entrée de son annonce : la sauvegarde d’avant porte encore le numéro précédent.
  const tour = e.phase === "annonce_tour" && !e.annonceFaite ? e.tour + 1 : e.tour;
  const ou = tour > 0 ? `Tour ${tour} sur ${e.toursTotal}, ` : "";
  const texte = debut ? `${ou}début : ${quoi}` : `${ou}${quoi}`;
  return typo(texte.charAt(0).toUpperCase() + texte.slice(1));
}

export interface Diagnostic {
  situation: "en_cours" | "en_pause" | "bloquee" | "attend_un_retour" | "lobby" | "finie";
  /** Ce que la partie attend, en une phrase. */
  attend: string;
  /** Temps de jeu avant que la partie avance seule, ou null. */
  resteMs: number | null;
  /** Ce qui cloche ou mérite un coup d’œil. */
  alertes: string[];
}

/** Le minuteur qui fera avancer la partie toute seule : celui de l’échéance affichée, sinon le premier à venir. */
function prochaineEcheance(p: Partie): { minuteur: Minuteur; echeance: number } | null {
  const attendus = p.minuteurs.flatMap((minuteur) => {
    const echeance = p.horloge.echeanceDe(minuteur);
    return echeance === null ? [] : [{ minuteur, echeance }];
  });
  const vise = p.attenteTele ? null : p.s.phaseFinA;
  const cle = (e: number): number => (vise === null ? e : Math.abs(e - vise));
  return attendus.sort((a, b) => cle(a.echeance) - cle(b.echeance))[0] ?? null;
}

export function diagnostiquer(p: Partie): Diagnostic {
  const s = p.s;
  const alertes: string[] = [];
  if (s.phase !== "lobby" && p.nbTeles === 0) alertes.push("Aucune télé n’est connectée.");
  const absents = s.joueurs.filter((j) => !j.retire && (j.confie ? !j.confie.connecte : !j.estBot && !j.connecte));
  if (absents.length > 0) alertes.push(`Téléphone déconnecté : ${liste(absents.map(nomJoueur))}.`);
  const blinksMax = BLINKS_MAX + (s.fin?.blinksFilants.length ?? 0); // les Blinks filants dépassent le plafond de la partie
  for (const j of s.joueurs) {
    const nom = nomJoueur(j);
    if (!Number.isInteger(j.pieces) || j.pieces < 0) alertes.push(`${nom} a un nombre de pièces impossible (${j.pieces}).`);
    if (!Number.isInteger(j.blinks) || j.blinks < 0 || j.blinks > blinksMax) alertes.push(`${nom} a ${j.blinks} Blinks (${blinksMax} au plus).`);
    if (j.inventaire.length > p.reglages.inventaire_max) alertes.push(`${nom} a ${j.inventaire.length} objets (${p.reglages.inventaire_max} au plus).`);
    if (j.position && !p.graphe.existe(j.position)) alertes.push(`${nom} est sur une case qui n’existe pas (${j.position}).`);
  }
  if (!p.graphe.existe(s.caseBlink)) alertes.push(`Le Blink est sur une case qui n’existe pas (${s.caseBlink}).`);

  const echeance = p.repriseEnAttente ? null : prochaineEcheance(p);
  const resteMs = echeance ? Math.max(0, echeance.echeance - p.horloge.maintenant()) : null;
  const fait = { alertes: alertes.map(typo), resteMs };
  if (s.phase === "lobby") return { situation: "lobby", attend: "Le Capitaine lance la partie.", ...fait };
  if (s.phase === "podium") return { situation: "finie", attend: "Le Capitaine relance une partie.", ...fait };
  if (p.enPause) return { situation: "en_pause", attend: "La reprise.", ...fait };
  if (p.repriseEnAttente) return { situation: "attend_un_retour", attend: "Le serveur a redémarré : la partie repart dès qu’un joueur rouvre la page sur son téléphone.", ...fait };
  // Une décision sur le plateau n’a pas de délai : tant qu’un téléphone branché peut répondre, la partie n’est pas bloquée.
  const attendus = joueursAttendus(p);
  if (!echeance && !attendus.some((j) => !j.estBot && j.connecte)) return { situation: "bloquee", attend: "Rien : plus aucun minuteur ne fera avancer la partie.", ...fait };
  const depuisS = attendus.length > 0 && s.attenteDepuis !== undefined ? Math.floor((p.horloge.maintenant() - s.attenteDepuis) / 1000) : 0;
  const depuis = depuisS < 10 ? "" : ` (depuis ${depuisS < 120 ? pluriel(depuisS, "seconde") : pluriel(Math.floor(depuisS / 60), "minute")})`;
  return { situation: "en_cours", attend: typo(decrireAttente(p).replace(/\.$/, `${depuis}.`)), ...fait };
}

function decrireAttente(p: Partie): string {
  const s = p.s;
  const actif = s.joueurActifId ? p.trouver(s.joueurActifId) : undefined;
  const qui = actif ? nomJoueur(actif) : "le joueur";
  if (p.attenteTele) return p.teleRepond && p.attenteTele.ids.length > 0 ? "La fin d’une animation à la télé." : "La fin d’une animation (durée prévue).";
  if (s.presentation) return `La fin du film « ${PRESENTATIONS[s.presentation.id]?.titre ?? s.presentation.id} », ou que tout le monde appuie sur « Passer ».`;
  switch (s.phase) {
    case "introduction":
      return "La fin de l’introduction.";
    case "ordre_passage":
      return `Le dé d’ordre de ${liste(s.ordreAttendus.map((id) => nomJoueur(p.joueur(id))))}.`;
    case "annonce_tour":
      return s.evenement?.etape === "choix" ? "Les réponses à l’événement, sur les téléphones." : "La fin de l’annonce.";
    case "tour_joueur":
      if (s.etape === "choix" && actif?.tour.lancerDemande) return `La fin des paris sur le dé de ${qui}.`;
      if (s.etape === "choix") return actif?.tour.ciblePendante ? `Que ${qui} choisisse une cible.` : `Que ${qui} lance son dé.`;
      if (s.etape === "route") return `Que ${qui} choisisse sa route.`;
      if (s.etape === "blink") return `Que ${qui} achète le Blink, ou le laisse.`;
      if (s.etape === "halte") return `Que ${qui} entre à ${s.halte?.nom.replace(/^La /, "la ") ?? "la boutique"}, ou passe.`;
      if (s.etape === "station") return `Que ${qui} finisse ses achats à la boutique.`;
      if (s.etape === "attraction") return `Que ${qui} choisisse à ${attractionPublique(p)?.nom.replace(/^La /, "la ") ?? "l’attraction"}.`;
      if (s.etape === "duel") return `Les dés du duel : ${liste(attendusDuel(p).map(nomJoueur))}.`;
      return `La suite du tour de ${qui}.`;
    case "mini_jeu":
      if (s.miniJeu?.sousPhase === "intro") return "La fin de la règle du mini-jeu.";
      if (s.miniJeu?.sousPhase === "entrainement") return "La fin de l’entraînement, ou que tous les joueurs appuient sur « Passer ».";
      return s.miniJeu?.sousPhase === "jeu" ? "La fin du mini-jeu." : "La fin des résultats du mini-jeu.";
    case "recompenses":
      return s.recompenses?.gagnant && !s.recompenses.choixFait ? `Que ${nomJoueur(p.joueur(s.recompenses.gagnant))} choisisse son objet gratuit.` : "La fin des récompenses.";
    default:
      return "La fin de l’étape.";
  }
}

// ---------- Pause ----------

/** Met la partie en pause, ou change la phrase affichée si elle l’est déjà. */
export function mettreEnPause(p: Partie, message: string | null): void {
  exigerPausePossible(p);
  const phrase = message === null ? null : verifierPhrase(p, message);
  p.transaction(() => {
    if (p.s.pause?.par === "capitaine") noter(p, "La pause du Capitaine devient une pause de dépannage.");
    else if (!p.enPause) noter(p, "Partie mise en pause.");
    poserPause(p, phrase);
  });
}

/**
 * « Pause » et « Reprendre » au téléphone du Capitaine. Sa pause ne coince personne : s’il est déconnecté, un autre joueur
 * peut relancer. Une pause de dépannage, elle, protège une réparation : seul l’outil de secours la lève.
 */
export function basculerPause(p: Partie, joueurId: IdJoueur, active: unknown): void {
  if (typeof active !== "boolean") throw new ErreurJeu("message_invalide", "Message de pause invalide.");
  const capitaine = p.s.capitaineId === null ? undefined : p.trouver(p.s.capitaineId);
  const remplace = !active && !capitaine?.connecte && p.joueur(joueurId).connecte;
  if (p.s.capitaineId !== joueurId && !remplace) throw new ErreurJeu("pas_capitaine", "Seul le Capitaine peut faire ça.");
  if (active) {
    exigerPausePossible(p);
    if (!p.enPause) p.transaction(() => poserPause(p, null, "capitaine"));
    return;
  }
  if (!p.enPause) return;
  if (p.s.pause?.par !== "capitaine") throw new ErreurJeu("partie_en_pause", "Un dépannage est en cours. La partie reprend bientôt.");
  p.transaction(() => leverPause(p));
}

function exigerPausePossible(p: Partie): void {
  if (p.s.phase === "lobby") throw refus("La partie n’a pas commencé : il n’y a rien à mettre en pause.");
  if (p.s.phase === "podium") throw refus("La partie est finie : il n’y a rien à mettre en pause.");
}

function poserPause(p: Partie, message: string | null, par?: "capitaine"): void {
  p.horloge.suspendre();
  const pause = { depuis: p.s.pause?.depuis ?? p.horloge.reelle(), message, ...(par ? { par } : {}) };
  p.s.pause = pause;
  p.modifierPointReprise((e) => (e.pause = pause));
  p.signaler();
}

/** Un téléphone est-il là pour jouer ? Sans personne, une phase rejouée partirait dans le vide. */
function humainPresent(p: Partie): boolean {
  return p.s.joueurs.some((j) => !j.retire && (j.confie ? j.confie.connecte : !j.estBot && j.connecte));
}

/** Fin de la pause : les minuteurs repartent avec le temps qu’il leur restait. */
export function reprendre(p: Partie): void {
  if (!p.enPause) throw refus("La partie n’est pas en pause.");
  p.transaction(() => {
    noter(p, "Partie reprise.");
    leverPause(p);
  });
}

function leverPause(p: Partie): void {
  p.s.pause = null;
  p.modifierPointReprise((e) => (e.pause = null));
  p.horloge.relancer();
  if (!p.repriseEnAttente) p.rattraperPresences();
  else {
    // La phase va recommencer : elle regardera elle-même qui est là.
    p.presencesEnAttente.clear();
    if (humainPresent(p)) p.relancerReprise(true); // on vient de le demander : on n’attend plus personne
  }
  p.signaler();
}

// ---------- Corrections ----------

export interface DemandeCorrection {
  joueurId: IdJoueur;
  /** Écart : +10 rend dix pièces, −10 en retire dix. */
  pieces?: number;
  blinks?: number;
  objetsAjoutes?: string[];
  objetsRetires?: string[];
  /** Case où poser le pion. */
  case?: string;
}

export interface FicheJoueur {
  pieces: number;
  blinks: number;
  prixProchainBlink: number;
  /** Secrets : jamais à la télé. */
  objets: string[];
  case: IdCase | null;
}

export function ficheJoueur(p: Partie, j: JoueurEtat): FicheJoueur {
  return { pieces: j.pieces, blinks: j.blinks, prixProchainBlink: prixBlinkJoueur(p, j), objets: j.inventaire.map(nomObjet), case: j.position };
}

/** Changement prêt à être fait : `avant` et `apres` se lisent sans rien toucher, `appliquer` le fait. */
export interface Preparation<T> {
  avant: T;
  apres: T;
  annonce: string;
  appliquer(): Intervention;
}

function exigerPartieLancee(p: Partie): void {
  if (p.s.phase === "lobby") throw refus("La partie n’a pas commencé : il n’y a rien à corriger.");
  // Dès la cérémonie des Blinks filants, le classement final est calculé : une correction n’y changerait rien.
  if (p.s.phase === "podium" || p.s.fin) {
    throw refus("Le classement final est déjà fait. Reviens d’abord à la sauvegarde « début : Blinks filants », corrige, puis reprends : le podium sera recalculé.");
  }
}

function ecart(nom: string, valeur: number | undefined, max: number): number {
  if (valeur === undefined) return 0;
  if (!Number.isInteger(valeur)) throw refus(`${nom} : il faut un nombre entier.`);
  if (Math.abs(valeur) > max) throw refus(`${nom} : ${max} au plus par correction. ${valeur} ressemble à une erreur.`);
  return valeur;
}

function lireObjets(noms: string[] | undefined): IdObjet[] {
  return (noms ?? []).map((nom) => {
    const cle = simplifier(nom);
    const objet = [...REGISTRE_OBJETS.values()].find((m) => simplifier(m.nom) === cle || simplifier(m.id) === cle);
    if (!objet || !(OBJETS as readonly string[]).includes(objet.id)) {
      throw refus(`« ${nom} » n’est pas un objet du jeu. Les objets : ${[...REGISTRE_OBJETS.values()].map((m) => m.nom).join(", ")}.`);
    }
    return objet.id;
  });
}

/** Sans accents, ni majuscules, ni ponctuation : « Clé de navette » et « cle_navette » se comparent. */
export function simplifier(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\bde\b|\bdu\b|\bla\b/g, "").replace(/[^a-z0-9]/g, "");
}

/** La case désignée, sans tenir compte des majuscules : « b2B » trouve « B2b », « p04 » trouve « P04 ». */
function trouverCase(p: Partie, texte: string): IdCase | null {
  const cle = texte.trim().toLowerCase();
  return p.graphe.ids.find((id) => id.toLowerCase() === cle) ?? null;
}

/** Le pion est-il en plein trajet ? Changer sa case à ce moment ferait partir la suite du trajet d’ailleurs. */
function enTrajet(p: Partie, j: JoueurEtat): boolean {
  return p.s.phase === "tour_joueur" && p.s.joueurActifId === j.id && !p.repriseEnAttente && ["deplacement", "route", "blink", "halte", "station", "attraction", "case", "duel"].includes(p.s.etape ?? "");
}

export function preparerCorrection(p: Partie, d: DemandeCorrection): Preparation<FicheJoueur> {
  exigerPartieLancee(p);
  const j = p.joueur(d.joueurId);
  const nom = nomJoueur(j);
  if (j.retire) throw refus(`${nom} n’est plus dans la partie.`);
  const pieces = ecart("Pièces", d.pieces, PIECES_PAR_CORRECTION_MAX);
  const blinks = ecart("Blinks", d.blinks, BLINKS_MAX);
  const ajoutes = lireObjets(d.objetsAjoutes);
  const retires = lireObjets(d.objetsRetires);
  const inutile = ajoutes.find((o) => !objetExiste(o, p.graphe.plateau));
  if (inutile) throw refus(`Ce plateau se joue sans l’objet « ${nomObjet(inutile)} ».`);

  if (j.pieces + pieces < 0) throw refus(`${nom} n’a que ${pluriel(j.pieces, "pièce")} : on ne peut pas lui en retirer ${-pieces}.`);
  if (j.blinks + blinks < 0) throw refus(`${nom} n’a que ${pluriel(j.blinks, "Blink")} : on ne peut pas lui en retirer ${-blinks}.`);
  if (blinks > 0 && j.blinks + blinks > BLINKS_MAX) throw refus(`${nom} aurait ${j.blinks + blinks} Blinks : le maximum est ${BLINKS_MAX}.`);
  const inventaire = retirerObjets(j.inventaire, retires, (o) => {
    throw refus(`${nom} n’a pas l’objet « ${nomObjet(o)} ».`);
  });
  inventaire.push(...ajoutes);
  const max = p.reglages.inventaire_max;
  if (ajoutes.length > 0 && inventaire.length > max) throw refus(`${nom} aurait ${inventaire.length} objets : le maximum est ${max}. Retire-lui un objet dans la même correction.`);

  let position = j.position;
  if (d.case !== undefined) {
    const voulue = trouverCase(p, d.case);
    if (!voulue) throw refus(`La case « ${d.case} » n’existe pas. Les cases vont de ${p.graphe.ids[0]} à ${p.graphe.ids.at(-1)}.`);
    if (j.position === null) throw refus(`${nom} n’est pas encore entré sur le plateau.`);
    if (enTrajet(p, j)) throw refus(`${nom} est en plein déplacement. Attends la fin de son tour, ou reviens au début de son tour, puis corrige.`);
    position = voulue;
  }
  if (pieces === 0 && blinks === 0 && ajoutes.length === 0 && retires.length === 0 && position === j.position) throw refus("Cette correction ne change rien.");

  const change = { pieces, blinks, ajoutes, retires, position: position === j.position ? null : position };
  const avant = ficheJoueur(p, j);
  const apres = ficheJoueur(p, { ...j, pieces: j.pieces + pieces, blinks: j.blinks + blinks, inventaire, position });
  const gains = [pieces > 0 && pluriel(pieces, "pièce"), blinks > 0 && pluriel(blinks, "Blink"), ajoutes.length > 0 && pluriel(ajoutes.length, "objet")].filter((x) => typeof x === "string");
  const pertes = [pieces < 0 && pluriel(-pieces, "pièce"), blinks < 0 && pluriel(-blinks, "Blink"), retires.length > 0 && pluriel(retires.length, "objet")].filter((x) => typeof x === "string");
  const faits = [gains.length > 0 && `récupère ${liste(gains)}`, pertes.length > 0 && `rend ${liste(pertes)}`, change.position && "change de case"].filter((x) => typeof x === "string");
  // « récupère 10 pièces et 1 Blink, et change de case » : une virgule quand le début porte déjà un « et ».
  const debut = faits.slice(0, -1).join(", ");
  const annonce = typo(`Correction : ${nom} ${debut ? `${debut}${debut.includes(" et ") ? "," : ""} et ` : ""}${faits.at(-1)}.`);

  return {
    avant,
    apres,
    annonce,
    appliquer: () =>
      p.transaction(() => {
        corriger(p.s, j.id, change, max);
        p.modifierPointReprise((e) => corriger(e, j.id, change, max));
        p.annoncer(annonce, ANNONCE_MS);
        return noter(p, annonce, {
          correction: {
            joueurId: j.id,
            pieces: -pieces,
            blinks: -blinks,
            objetsAjoutes: retires,
            objetsRetires: ajoutes,
            ...(change.position && avant.case ? { case: avant.case } : {}),
          },
        });
      }),
  };
}

function retirerObjets(inventaire: IdObjet[], retires: IdObjet[], absent: (o: IdObjet) => void): IdObjet[] {
  const reste = [...inventaire];
  for (const o of retires) {
    const i = reste.indexOf(o);
    if (i < 0) absent(o);
    else reste.splice(i, 1);
  }
  return reste;
}

/**
 * Applique l’écart à un état. L’état vivant a déjà été vérifié ; le point de reprise (début du tour) peut avoir d’autres
 * valeurs, d’où les bornes : jamais de négatif, 4 Blinks, inventaire plafonné.
 */
function corriger(e: EtatMoteur, id: IdJoueur, c: { pieces: number; blinks: number; ajoutes: IdObjet[]; retires: IdObjet[]; position: IdCase | null }, max: number): void {
  const j = e.joueurs.find((x) => x.id === id);
  if (!j) return;
  j.pieces = Math.max(0, j.pieces + c.pieces);
  j.blinks = Math.min(Math.max(BLINKS_MAX, j.blinks), Math.max(0, j.blinks + c.blinks));
  if (c.ajoutes.length > 0 || c.retires.length > 0) {
    const reste = retirerObjets(j.inventaire, c.retires, () => undefined);
    j.inventaire = [...reste, ...c.ajoutes].slice(0, Math.max(max, reste.length));
    // La cible demandée au téléphone n’a plus de sens si l’objet est parti.
    if (j.tour.ciblePendante && !j.inventaire.includes(j.tour.ciblePendante)) j.tour.ciblePendante = null;
    if (e.recompenses?.gagnant === id && e.recompenses.inventairePlein) e.recompenses.inventairePlein = j.inventaire.length >= max;
  }
  if (c.position) j.position = c.position;
}

export function preparerBlink(p: Partie, voulue: string): Preparation<{ case: IdCase }> {
  exigerPartieLancee(p);
  const c = trouverCase(p, voulue) ?? "";
  const conseillees = (): string => {
    const places = placesBlink(p);
    return places.length > 0 ? ` Places qui respectent la distance avec les joueurs : ${places.slice(0, 8).join(", ")}.` : "";
  };
  if (!p.graphe.emplacementsBlink.includes(c)) throw refus(`Le Blink ne peut pas se poser sur « ${voulue} ».${conseillees()}`);
  if (c === p.s.caseBlink) throw refus(`Le Blink est déjà sur ${c}.`);
  if (p.s.phase === "tour_joueur" && !p.repriseEnAttente && ["deplacement", "route", "blink", "halte", "station", "attraction"].includes(p.s.etape ?? "")) {
    throw refus("Un pion est en plein déplacement. Attends la fin de ce tour pour bouger le Blink.");
  }
  const dessus = p.s.joueurs.find((j) => !j.retire && j.position === c);
  if (dessus) throw refus(`${nomJoueur(dessus)} est sur ${c} : le Blink ne se pose jamais sur un joueur.${conseillees()}`);
  const avant = { case: p.s.caseBlink };
  const annonce = typo("Correction : le Blink change de place.");
  const poser = (e: EtatMoteur): void => {
    e.caseBlink = c;
    e.blinkAchete = false;
    e.blinkEnvole = false;
  };
  return {
    avant,
    apres: { case: c },
    annonce,
    appliquer: () =>
      p.transaction(() => {
        poser(p.s);
        p.modifierPointReprise(poser);
        p.annoncer(annonce, ANNONCE_MS);
        return noter(p, annonce, { blink: avant.case });
      }),
  };
}

// ---------- La Citerne et les Pousses ----------

export interface DemandePlateau {
  /** Nouveau total de la Citerne. */
  citerne?: number;
  /** Pousse à poser sur une case pour ce joueur, ou à retirer (`joueurId` null). `tour` : son âge, rendu par une annulation. */
  pousse?: { case: string; joueurId: IdJoueur | null; tour?: number };
}

export interface FichePlateau {
  citerne: number;
  /** « P05 : Lou », de la plus ancienne à la plus récente. */
  pousses: string[];
}

/** Citerne ou Pousses : ce plateau a-t-il quelque chose à corriger ici ? */
export function plateauCorrigeable(p: Partie): boolean {
  return citerneActive(p) || poussesActives(p);
}

export function fichePlateau(p: Partie, e: EtatMoteur = p.s): FichePlateau {
  return { citerne: e.citerne, pousses: e.pousses.map((x) => `${x.caseId} : ${nomJoueur(p.joueur(x.joueurId))}`) };
}

export function preparerPlateau(p: Partie, d: DemandePlateau): Preparation<FichePlateau> {
  exigerPartieLancee(p);
  const { citerne } = p.reglages.attractions;
  if (!plateauCorrigeable(p)) throw refus("Cette partie se joue sans Citerne ni Pousses.");
  if (d.citerne !== undefined && !citerneActive(p)) throw refus("Cette partie se joue sans Citerne.");
  if (d.pousse && !poussesActives(p)) throw refus("Cette partie se joue sans Pousses.");
  const inverse: DemandePlateau = {};
  const faits: string[] = [];
  if (d.citerne !== undefined && d.citerne !== p.s.citerne) {
    if (d.citerne < 0 || d.citerne > citerne.max) throw refus(`La Citerne contient de 0 à ${pluriel(citerne.max, "pièce")}.`);
    inverse.citerne = p.s.citerne;
    faits.push(`la Citerne contient ${pluriel(d.citerne, "pièce")}`);
  }
  let caseId: IdCase | null = null;
  const proprietaire = d.pousse?.joueurId ?? null;
  if (d.pousse) {
    caseId = trouverCase(p, d.pousse.case);
    if (!caseId) throw refus(`La case « ${d.pousse.case} » n’existe pas.`);
    const actuelle = p.s.pousses.find((x) => x.caseId === caseId);
    if (proprietaire === null) {
      if (!actuelle) throw refus(`Il n’y a pas de Pousse en ${caseId}.`);
      faits.push(`la Pousse de ${nomJoueur(p.joueur(actuelle.joueurId))} disparaît`);
    } else {
      const j = p.joueur(proprietaire);
      if (j.retire) throw refus(`${nomJoueur(j)} n’est plus dans la partie.`);
      const empechement = empechementPousse(p, caseId);
      if (empechement) throw refus(empechement);
      const places = poussesParJoueur(p);
      if (p.s.pousses.filter((x) => x.joueurId === j.id).length >= places) throw refus(`${nomJoueur(j)} a déjà ${places > 1 ? `${places} Pousses. Retires-en une` : "une Pousse. Retire-la"} d’abord.`);
      faits.push(`${nomJoueur(j)} retrouve une Pousse`);
    }
    inverse.pousse = { case: caseId, joueurId: actuelle?.joueurId ?? null, ...(actuelle?.tour === undefined ? {} : { tour: actuelle.tour }) };
  }
  if (faits.length === 0) throw refus("Cette correction ne change rien.");
  const age = d.pousse?.tour === undefined ? tourDePlantation(p) : { tour: d.pousse.tour };
  const poser = (e: EtatMoteur): void => {
    if (d.citerne !== undefined) e.citerne = d.citerne;
    if (caseId === null) return;
    e.pousses = e.pousses.filter((x) => x.caseId !== caseId);
    if (proprietaire !== null) e.pousses.push({ caseId, joueurId: proprietaire, ...age });
    e.pousses.sort((a, b) => (a.tour ?? 0) - (b.tour ?? 0)); // la plus ancienne reste la première à faner
  };
  const apres = JSON.parse(JSON.stringify(p.s)) as EtatMoteur;
  poser(apres);
  const annonce = typo(`Correction : ${liste(faits)}.`);
  return {
    avant: fichePlateau(p),
    apres: fichePlateau(p, apres),
    annonce,
    appliquer: () =>
      p.transaction(() => {
        poser(p.s);
        p.modifierPointReprise(poser);
        p.annoncer(annonce, ANNONCE_MS);
        return noter(p, annonce, { plateau: inverse });
      }),
  };
}

/** Prépare l’annulation d’une correction (la dernière par défaut) : l’écart inverse, ce qui s’est passé depuis reste. */
export function preparerAnnulation(p: Partie, numero?: number): Preparation<FicheJoueur | FichePlateau | { case: IdCase }> & { intervention: Intervention } {
  const possibles = lireInterventions(p).filter((i) => i.inverse && !i.annulee);
  const i = numero === undefined ? possibles.at(-1) : possibles.find((x) => x.numero === numero);
  if (!i?.inverse) throw refus(numero === undefined ? "Il n’y a aucune correction à annuler." : `La correction n° ${numero} n’existe pas, ou elle est déjà annulée.`);
  const prep: Preparation<FicheJoueur | FichePlateau | { case: IdCase }> =
    "blink" in i.inverse ? preparerBlink(p, i.inverse.blink) : "plateau" in i.inverse ? preparerPlateau(p, i.inverse.plateau) : preparerCorrection(p, i.inverse.correction);
  return {
    ...prep,
    intervention: i,
    appliquer: () => {
      const faite = prep.appliquer();
      i.annulee = true;
      return faite;
    },
  };
}

// ---------- Message à la télé ----------

/** Une phrase pour la table : courte, sur une ligne, et qui ne trahit pas ce qu’un joueur garde pour lui. */
function verifierPhrase(p: Partie, texte: string): string {
  // eslint-disable-next-line no-control-regex -- on retire justement les caractères de contrôle
  const phrase = texte.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  if (phrase.length === 0) throw refus("Le message est vide.");
  if ([...phrase].length > MESSAGE_TELE_MAX) throw refus(`Le message est trop long pour la télé : ${MESSAGE_TELE_MAX} caractères au plus.`);
  const lu = simplifier(phrase);
  const trahi = p.s.joueurs.flatMap((j) => j.inventaire).map(nomObjet).find((nom) => lu.includes(simplifier(nom)));
  if (trahi) throw refus(`Ce message cite « ${trahi} », un objet qu’un joueur garde secret. Écris-le sans nommer l’objet.`);
  return typo(phrase);
}

export function preparerMessage(p: Partie, texte: string): { texte: string; appliquer(): Intervention } {
  const phrase = verifierPhrase(p, texte);
  return {
    texte: phrase,
    appliquer: () =>
      p.transaction(() => {
        p.annoncer(phrase, ANNONCE_MS);
        return noter(p, `Message à la télé : ${phrase}`);
      }),
  };
}

// ---------- Débloquer, passer, rejouer ----------

/**
 * `suite` : n’attend plus (le jeu joue le choix par défaut de ceux que l’on attend, le mini-jeu se termine avec les
 * réponses reçues). `rejouer` : recommence la phase, ou le tour du joueur, depuis son début.
 * `sauter` : abandonne le tour du joueur, le mini-jeu ou l’introduction, et passe à ce qui vient après.
 */
export type FaconDePasser = "suite" | "rejouer" | "sauter";

export interface PreparationPassage {
  /** Ce qui va se passer, en une phrase. */
  effet: string;
  appliquer(): Intervention;
}

export function preparerPassage(p: Partie, facon: FaconDePasser): PreparationPassage {
  const s = p.s;
  if (s.phase === "lobby") throw refus("La partie n’a pas commencé : le Capitaine doit la lancer.");
  if (s.phase === "podium") throw refus("La partie est finie : il n’y a plus d’étape à passer.");
  if (p.repriseEnAttente && facon !== "rejouer") throw refus("La phase n’a pas encore recommencé. Reprends d’abord la partie, puis passe l’étape si besoin.");
  const { effet } = choisirPassage(p, facon);
  const ou = (): string => [s.phase, s.sousPhase, s.etape, s.joueurActifId, s.presentation?.id].join();
  return {
    effet: typo(effet),
    appliquer: () =>
      p.transaction(() => {
        const avant = ou();
        const i = noter(p, typo(`Étape débloquée. ${effet}`));
        // Passer une étape, c’est vouloir que la partie avance : la pause s’arrête là. Un départ noté pendant la pause a pu
        // suffire à faire avancer la partie : on ne passe pas une étape de plus.
        if (p.enPause) reprendre(p);
        if (facon === "rejouer" || ou() === avant) choisirPassage(p, facon).faire();
        p.signaler();
        return i;
      }),
  };
}

function choisirPassage(p: Partie, facon: FaconDePasser): { effet: string; faire: () => void } {
  const s = p.s;
  const actif = s.joueurActifId ? p.trouver(s.joueurActifId) : undefined;
  const qui = actif ? nomJoueur(actif) : "le joueur";
  if (facon === "rejouer") {
    const point = p.lirePointReprise();
    if (!point) throw refus("Aucune sauvegarde ne permet de recommencer cette étape.");
    return {
      effet: `On recommence : ${nommerMoment(point)}.`,
      faire: () => {
        p.repriseEnAttente = false;
        p.reposerEtat(point);
        p.rng.poserEtat(point.rngEtat);
        remettreAuDebut(p);
        p.verifierCapitaine();
        entrerPhase(p);
      },
    };
  }
  if (facon === "sauter") {
    switch (s.phase) {
      case "introduction":
        return { effet: "L’introduction est passée, place au dé d’ordre.", faire: () => passerIntroduction(p) };
      case "tour_joueur":
        return { effet: `Le tour de ${qui} s’arrête là, on passe au suivant.`, faire: () => prochainJoueurDuTour(p) };
      case "annonce_tour":
        return {
          effet: "L’annonce et son événement sont abandonnés, place au premier joueur.",
          faire: () => {
            s.evenement = null;
            prochainJoueurDuTour(p);
          },
        };
      case "mini_jeu":
        if (s.miniJeu?.sousPhase === "resultats") return { effet: "Les résultats du mini-jeu sont gardés, place aux récompenses.", faire: () => avancerMiniJeu(p) };
        return { effet: "Le mini-jeu est annulé, tout le monde reçoit les mêmes pièces.", faire: () => annulerMiniJeu(p) };
      case "recompenses":
        return { effet: "Les récompenses sont données, place à la suite.", faire: () => finRecompenses(p) };
      case "ordre_passage":
      case "transition_mini_jeu":
      case "bonus_fin":
        break; // rien à abandonner ici : la suite normale suffit
    }
  }
  if (s.phase === "mini_jeu" && !p.attenteTele) {
    const suite = {
      intro: s.presentation ? "Le film s’arrête, place à la suite." : "Le mini-jeu commence.",
      entrainement: "L’entraînement s’arrête, le vrai jeu commence.",
      jeu: "Le mini-jeu s’arrête, avec les réponses déjà reçues.",
      resultats: "Place aux récompenses.",
    };
    return { effet: suite[s.miniJeu?.sousPhase ?? "resultats"], faire: () => avancerMiniJeu(p) };
  }
  const attendus = joueursAttendus(p);
  if (attendus.length > 0) {
    const effet = s.etape === "duel" ? "Le jeu lance les dés qui manquent au duel." : `Le jeu joue à la place de ${liste(attendus.map(nomJoueur))} pour cette étape.`;
    return { effet, faire: () => void jouerDefaut(p) };
  }
  const echeance = prochaineEcheance(p);
  if (!echeance) {
    // Plus aucun minuteur : la partie est vraiment figée, on reprend l’étape à son début.
    return choisirPassage(p, "rejouer");
  }
  return { effet: "On passe à l’étape suivante sans attendre.", faire: () => void p.horloge.declencher(echeance.minuteur) };
}

/** Efface ce qui décrit le milieu d’une phase : la phase va recommencer à son début. */
function remettreAuDebut(p: Partie): void {
  p.s.sousPhase = null;
  p.s.etape = null;
  p.s.pasRestants = null;
  p.s.phaseFinA = null;
  p.s.termineLe = null;
}

// ---------- Retour à une sauvegarde ----------

export interface LigneSauvegarde {
  numero: number;
  heure: number;
  texte: string;
}

export function listerSauvegardes(p: Partie): LigneSauvegarde[] {
  return p.sauvegardes.map(({ numero, heure, etat }) => ({ numero, heure, texte: nommerMoment(JSON.parse(etat) as EtatMoteur, true) }));
}

export interface EcartJoueur {
  pseudo: string;
  avant: FicheJoueur;
  apres: FicheJoueur;
}

export interface PreparationRetour {
  sauvegarde: LigneSauvegarde;
  /** Joueurs dont la fiche change. */
  ecarts: EcartJoueur[];
  /** Corrections faites après cette sauvegarde : le retour les efface, il faut les refaire. */
  correctionsPerdues: string[];
  appliquer(): Intervention;
}

/**
 * Remet la partie dans l’état d’une sauvegarde. Elle reste en pause : la télé et les téléphones se remettent d’accord sur
 * l’état restauré, et la phase recommence à la reprise. Mêmes dés que la première fois, sauf `nouveauxTirages`.
 */
export function preparerRetour(p: Partie, numero: number, nouveauxTirages = false): PreparationRetour {
  const garde = p.sauvegardes.find((x) => x.numero === numero);
  if (!garde) throw refus(p.sauvegardes.length === 0 ? "Aucune sauvegarde pour cette partie : elle n’a pas commencé." : `La sauvegarde n° ${numero} n’existe pas, ou elle est trop ancienne. Demande la liste.`);
  const ancien = JSON.parse(garde.etat) as EtatMoteur;
  const sauvegarde = { numero, heure: garde.heure, texte: nommerMoment(ancien, true) };
  const ecarts = ancien.joueurs.flatMap((apres) => {
    const avant = p.trouver(apres.id);
    if (!avant) return [];
    const e = { pseudo: nomJoueur(avant), avant: ficheJoueur(p, avant), apres: ficheJoueur(p, apres) };
    return JSON.stringify(e.avant) === JSON.stringify(e.apres) ? [] : [e];
  });
  return {
    sauvegarde,
    ecarts,
    correctionsPerdues: lireInterventions(p).filter((i) => i.inverse && !i.annulee && i.sauvegarde > numero).map((i) => i.texte),
    appliquer: () =>
      p.transaction(() => {
        const texte = typo(`Retour en arrière : ${sauvegarde.texte}.`);
        p.horloge.suspendre();
        p.s.pause ??= { depuis: p.horloge.reelle(), message: null };
        p.reposerEtat(ancien);
        p.rng.poserEtat(nouveauxTirages ? graineAleatoire() : ancien.rngEtat);
        remettreAuDebut(p);
        p.presencesEnAttente.clear();
        p.repriseEnAttente = true;
        p.verifierCapitaine();
        p.snapshot();
        p.annoncer(typo(`On recommence : ${nommerEtape(ancien, true)}.`), ANNONCE_MS);
        // Les corrections d’après cette sauvegarde n’existent plus : elles ne sont plus à annuler.
        for (const i of lireInterventions(p)) if (i.inverse && i.sauvegarde > numero) i.annulee = true;
        return noter(p, texte);
      }),
  };
}

// ---------- Confier un joueur à un bot ----------

export function preparerConfier(p: Partie, joueurId: IdJoueur): { effet: string; appliquer(): Intervention } {
  const j = p.joueur(joueurId);
  const nom = nomJoueur(j);
  if (p.s.phase === "lobby" || p.s.phase === "podium") throw refus("On ne confie un joueur à un bot que pendant la partie.");
  if (j.confie) throw refus(`Un bot joue déjà à la place de ${nom}.`);
  if (j.estBot) throw refus(`${nom} est déjà un bot.`);
  if (j.retire) throw refus(`${nom} n’est plus dans la partie.`);
  if (!j.profilValide) throw refus(`${nom} n’a pas encore choisi son pseudo.`);
  const effet = `Un bot joue à la place de ${nom}, qui garde ses pièces, ses Blinks et ses objets.`;
  return {
    effet,
    appliquer: () =>
      p.transaction(() => {
        const confie = { connecte: j.connecte };
        const poser = (e: EtatMoteur): void => {
          const x = e.joueurs.find((y) => y.id === j.id);
          if (x) Object.assign(x, { confie, estBot: true, connecte: true, deconnecteDepuis: null, toursAbsence: 0 });
        };
        poser(p.s);
        p.modifierPointReprise(poser);
        p.oublierPrive(j.id);
        p.verifierCapitaine();
        // En pause, ses gestes sont programmés tout de suite mais ne partiront qu’à la reprise.
        if (!p.repriseEnAttente) p.bots.reprendre(j.id);
        p.presenceRendue(j.id);
        p.annoncer(typo(`Un bot joue à la place de ${nom} pour l’instant.`), ANNONCE_MS);
        return noter(p, effet);
      }),
  };
}

export function preparerRendre(p: Partie, joueurId: IdJoueur): { effet: string; appliquer(): Intervention } {
  const j = p.joueur(joueurId);
  const nom = nomJoueur(j);
  const confie = j.confie;
  if (!confie) throw refus(j.estBot ? `${nom} est un vrai bot : il n’y a pas de téléphone à qui rendre la main.` : `${nom} joue déjà avec son téléphone.`);
  const effet = confie.connecte ? `${nom} reprend la main sur son téléphone.` : `${nom} reprendra la main dès que son téléphone sera reconnecté.`;
  return {
    effet,
    appliquer: () =>
      p.transaction(() => {
        const present = confie.connecte;
        const poser = (e: EtatMoteur): void => {
          const x = e.joueurs.find((y) => y.id === j.id);
          if (x) Object.assign(x, { confie: null, estBot: false, connecte: present, connecteDepuis: present ? p.horloge.maintenant() : null, deconnecteDepuis: present ? null : p.horloge.maintenant() });
        };
        poser(p.s);
        p.modifierPointReprise(poser);
        p.oublierPrive(j.id);
        p.verifierCapitaine();
        // Les gestes programmés du bot tombent ; ceux des autres bots sont reprogrammés. En mini-jeu, le pilote des bots
        // vérifie lui-même qu’il parle encore pour un bot.
        if (p.s.phase !== "mini_jeu" && !p.repriseEnAttente) {
          for (const m of p.minuteursBots) m.annuler();
          p.minuteursBots = [];
          p.bots.planifierEtape();
        }
        p.presenceRendue(j.id);
        p.annoncer(typo(`${nom} reprend la main.`), ANNONCE_MS);
        return noter(p, effet);
      }),
  };
}
