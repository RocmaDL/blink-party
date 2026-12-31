// Événements aléatoires du plateau : tirage, annonce, choix aux téléphones, danger annoncé (spec du 22/12/2026,
// docs/superpowers/specs/2026-12-22-evenements-aleatoires.md). Tout se passe dans la phase `annonce_tour`, après
// l’annonce du tour et avant le premier joueur :
//   danger annoncé au tour d’avant → tirage et annonce → [choix, sans délai → résultat] → premier joueur.
// Reprise après redémarrage : le point de reprise est l’entrée de la phase. L’annonce recommence, l’aléa sauvegardé
// redonne le même événement, et le choix est reposé.
import { aEvenement, dureeMs, tourNouveaute, type DonneesSceneEvenement, type EvenementPublic, type IdEvenement } from "@blink/shared";
import type { ContexteEvenement, ModuleEvenement, ResultatEvenement } from "../evenements/contrat.js";
import { REGISTRE_EVENEMENTS } from "../evenements/index.js";
import { attendreDecision, estAbsent } from "./attente-moteur.js";
import { deplacerBlink, placesBlinkDuQuartier } from "./blink-moteur.js";
import { verserEnsemble } from "./citerne-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { typo } from "./notions.js";
import type { Partie } from "./partie.js";
import { listeNavettesOuvertes } from "./route-moteur.js";
import { attendreTele } from "./synchro-tele.js";
import { prochainJoueurDuTour } from "./tour-joueur.js";
import { coteOuvert } from "./tournesol-moteur.js";
import type { EvenementEtat, JoueurEtat } from "./types.js";

// ---------- Tirage ----------

/** Un événement est-il prévu au début de ce tour ? Le premier arrive avec les cases Chaos. */
export function estTourEvenement(p: Partie, tour = p.s.tour): boolean {
  const r = p.reglages.evenements;
  const premier = p.reglages.evolution.actif ? Math.max(r.premier_tour, tourNouveaute("chaos", p.s.toursTotal, p.graphe.plateau)) : r.premier_tour;
  if (!r.actif || tour < premier || (tour >= p.s.toursTotal && !r.dernier_tour)) return false;
  return (tour - premier) % Math.max(1, r.tous_les) === 0;
}

function contexte(p: Partie, id: IdEvenement): ContexteEvenement {
  return {
    api: p.api,
    params: p.reglages.evenements.liste[id] ?? { actif: false, poids: 0 },
    ouvertes: new Set(listeNavettesOuvertes(p)),
    aidePermise: p.rattrapagePermis,
    cote: coteOuvert(p),
    placesBlink: (quartier) => placesBlinkDuQuartier(p, quartier),
    deplacerBlink: (vers) => deplacerBlink(p, vers),
  };
}

function module(id: IdEvenement): ModuleEvenement {
  const m = REGISTRE_EVENEMENTS.get(id);
  if (!m) throw new Error(`Événement inconnu : ${id}`);
  return m;
}

/** Événements qui peuvent être tirés maintenant : au goût du plateau, actifs, permis par les garde-fous, et pas encore vus si possible. */
function candidats(p: Partie): ModuleEvenement[] {
  const r = p.reglages.evenements;
  const trop = Math.max(0, ...p.actifs().map((j) => j.blinks)) >= r.blinks_max_pour_aide;
  // Un danger annoncé frappe au tour suivant : il faut qu’il y en ait un.
  const resteUnTour = p.s.tour < p.s.toursTotal;
  const permis = [...REGISTRE_EVENEMENTS.values()].filter((m) => {
    const reglage = r.liste[m.id];
    return aEvenement(p.graphe.plateau, m.id) && reglage?.actif === true && reglage.poids > 0 && !(m.aideBlink && trop) && !(m.danger && !resteUnTour);
  });
  const vus = p.s.evenementsVus ?? [];
  const neufs = permis.filter((m) => !vus.includes(m.id));
  return neufs.length > 0 ? neufs : permis.filter((m) => m.id !== vus[vus.length - 1]);
}

/** Tire un événement avec l’aléa de la partie. Null : aucun n’a de sens maintenant. */
export function tirerEvenement(p: Partie): EvenementEtat | null {
  let restants = candidats(p);
  while (restants.length > 0) {
    const m = p.rng.pondere(restants, (x) => p.reglages.evenements.liste[x.id]?.poids ?? 0);
    const ctx = contexte(p, m.id);
    const cible = m.preparer(ctx);
    if (cible) {
      return {
        id: m.id,
        nom: m.nom,
        texte: typo(m.texte(ctx, cible)),
        rappel: typo(m.rappel(ctx, cible)),
        etape: m.danger ? "annonce" : "actif",
        tourFin: p.s.tour + Math.max(0, m.dureeTours - 1),
        ...cible,
      };
    }
    restants = restants.filter((x) => x !== m);
  }
  return null;
}

// ---------- Déroulé ----------

/** Au début d’un tour : l’événement dont l’effet est terminé s’en va (un danger annoncé reste, il va frapper). */
export function terminerEvenementPasse(p: Partie): void {
  const e = p.s.evenement;
  if (e && e.etape !== "annonce" && e.tourFin < p.s.tour) p.s.evenement = null;
}

const ANNONCE_MIN_MS = 7000;
const LECTURE_MAX_MS = 11_000;

/** Temps de lire la phrase d’un événement, qui n’a pas de voix : 2 s + 0,35 s par mot. */
function lectureMs(texte: string): number {
  const mots = texte.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(LECTURE_MAX_MS, 2000 + 350 * mots);
}

function scene(p: Partie, e: EvenementEtat, temps: DonneesSceneEvenement["temps"], texte: string): void {
  const donnees: DonneesSceneEvenement = {
    id: e.id,
    temps,
    nom: e.nom,
    texte: typo(texte),
    ...(e.quartier ? { quartier: e.quartier } : {}),
    ...(e.cases ? { cases: e.cases } : {}),
    ...(e.joueurs ? { joueurs: e.joueurs } : {}),
    ...(e.valeur !== undefined ? { valeur: e.valeur } : {}),
    ...(e.options ? { options: e.options } : {}),
    ...(temps === "resultat" && e.reponses ? { reponses: e.reponses } : {}),
  };
  // Une annonce promène la caméra d’un bout à l’autre du plateau : jamais moins de 7 s, sinon on ne voit rien.
  const lecture = temps === "annonce" ? Math.max(lectureMs(texte), ANNONCE_MIN_MS) : lectureMs(texte);
  const duree = Math.min(lecture, dureeMs("scene_max"));
  p.evenement({ type: "scene", nom: "evenement", dureeMs: duree, donnees: donnees as unknown as Record<string, unknown> });
}

/** Attend que la télé ait joué ce qui a été émis depuis `avant` : les scènes, puis un temps par nature d’effet. */
function attendreEffets(p: Partie, avant: number, suite: () => void): void {
  const evts = p.evenementsDepuis(avant);
  let ms = evts.reduce((t, e) => t + (e.type === "scene" ? e.dureeMs : 0), 0);
  if (evts.some((e) => e.type === "pieces")) ms += dureeMs("effet_case");
  if (evts.some((e) => e.type === "objet_gagne")) ms += dureeMs("effet_case");
  if (evts.some((e) => e.type === "blink_deplace")) ms += dureeMs("blink_deplace");
  attendreTele(p, evts.map((e) => e.id), ms, suite);
}

/** Point d’entrée, après l’annonce du tour : danger, tirage, choix, puis premier joueur. */
export function deroulerEvenements(p: Partie): void {
  const e = p.s.evenement;
  if (e?.etape === "annonce" && e.tourFin <= p.s.tour) {
    const resultat = module(e.id).frapper?.(contexte(p, e.id), e) ?? { texte: e.texte };
    p.s.evenement = null;
    jouerResultat(p, e, "effet", resultat, () => annoncerEvenement(p));
    return;
  }
  annoncerEvenement(p);
}

/** La phrase et la scène d’abord, puis l’effet : la table voit la cause avant la conséquence. */
function jouerResultat(p: Partie, e: EvenementEtat, temps: "resultat" | "effet", r: ResultatEvenement, suite: () => void): void {
  const avant = p.s.compteurEvenements;
  if (r.joueurs) e.joueurs = r.joueurs;
  if (r.cases) e.cases = r.cases;
  scene(p, e, temps, r.texte);
  verserEnsemble(p, () => r.appliquer?.()); // plusieurs perdants : un seul versement à la Citerne
  p.signaler();
  attendreEffets(p, avant, suite);
}

function annoncerEvenement(p: Partie): void {
  if (!estTourEvenement(p) || p.s.evenement) return prochainJoueurDuTour(p);
  const e = tirerEvenement(p);
  if (!e) return prochainJoueurDuTour(p);
  const m = module(e.id);
  p.s.evenement = e;
  (p.s.evenementsVus ??= []).push(e.id);
  const avant = p.s.compteurEvenements;
  scene(p, e, "annonce", e.texte);
  m.appliquer?.(contexte(p, e.id), e);
  p.signaler();
  attendreEffets(p, avant, () => (m.choix ? ouvrirChoix(p) : finirAnnonce(p)));
}

function finirAnnonce(p: Partie): void {
  const e = p.s.evenement;
  if (e && module(e.id).dureeTours === 0) p.s.evenement = null;
  prochainJoueurDuTour(p);
}

// ---------- Choix aux téléphones ----------

function choixEnCours(p: Partie): EvenementEtat | null {
  const e = p.s.evenement;
  return p.s.phase === "annonce_tour" && e?.etape === "choix" ? e : null;
}

/** Joueurs dont on attend la réponse : les bots et les humains connectés. Un absent ne retient jamais la table. */
export function attendusEvenement(p: Partie): JoueurEtat[] {
  return p.actifs().filter((j) => !estAbsent(j));
}

/** Ce joueur doit-il encore répondre à l’événement en cours ? */
export function doitRepondre(p: Partie, j: JoueurEtat): EvenementEtat | null {
  const e = choixEnCours(p);
  return e && p.estActif(j) && e.reponses?.[j.id] === undefined ? e : null;
}

function ouvrirChoix(p: Partie): void {
  const e = p.s.evenement;
  if (!e) return prochainJoueurDuTour(p);
  p.annulerMinuteurs();
  e.etape = "choix";
  e.reponses = {};
  attendreDecision(p);
  verifierReponses(p);
}

/** Réponse d’un joueur (action `repondre_evenement`). Une seule, secrète jusqu’au résultat. */
export function repondreEvenement(p: Partie, j: JoueurEtat, option: string): void {
  const e = choixEnCours(p);
  if (!e) throw new ErreurJeu("hors_phase", "Il n’y a rien à choisir en ce moment.");
  if (e.reponses?.[j.id] !== undefined) throw new ErreurJeu("deja_repondu", "Tu as déjà répondu.");
  if (!e.options?.some((o) => o.id === option)) throw new ErreurJeu("option_invalide", "Ce choix n’existe pas.");
  (e.reponses ??= {})[j.id] = option;
  p.signaler();
  verifierReponses(p);
}

/** Ferme le choix dès que plus personne n’est attendu (réponse, déconnexion, départ). */
export function verifierReponses(p: Partie): void {
  const e = choixEnCours(p);
  if (e && attendusEvenement(p).every((j) => e.reponses?.[j.id] !== undefined)) fermerChoix(p);
}

/** Le choix s’arrête là : une réponse qui manque vaut celle par défaut, ou une abstention. */
export function fermerChoix(p: Partie): void {
  const e = choixEnCours(p);
  if (!e) return;
  p.annulerMinuteurs();
  const choix = module(e.id).choix;
  if (!choix) return prochainJoueurDuTour(p);
  const reponses = { ...e.reponses };
  if (choix.parDefaut !== null) for (const j of p.actifs()) reponses[j.id] ??= choix.parDefaut;
  e.reponses = reponses;
  e.etape = "actif";
  jouerResultat(p, e, "resultat", choix.resoudre(contexte(p, e.id), e, reponses), () => finirAnnonce(p));
}

/** Choix d’un bot, avec l’aléa des bots (jamais celui de la partie). */
export function choixBot(p: Partie, bot: JoueurEtat): string | null {
  const e = doitRepondre(p, bot);
  const choix = e ? module(e.id).choix : undefined;
  return e && choix ? choix.bot(contexte(p, e.id), bot, e.options ?? [], p.botRng) : null;
}

// ---------- Vues ----------

export function consigneEvenement(e: EvenementEtat): string {
  return module(e.id).choix?.consigne ?? "";
}

/** L’événement vu par tous : les réponses restent secrètes, seul le fait d’avoir répondu est public. */
export function evenementPublic(p: Partie): EvenementPublic | null {
  const e = p.s.evenement;
  if (!e || p.s.phase === "bonus_fin" || p.s.phase === "podium" || p.s.phase === "lobby") return null;
  return {
    id: e.id,
    nom: e.nom,
    texte: e.texte,
    rappel: e.rappel,
    etape: e.etape,
    tourFin: e.tourFin,
    ...(e.quartier ? { quartier: e.quartier } : {}),
    ...(e.cases ? { cases: e.cases } : {}),
    ...(e.joueurs ? { joueurs: e.joueurs } : {}),
    ...(e.valeur !== undefined ? { valeur: e.valeur } : {}),
    ...(e.etape === "choix" ? { repondu: Object.keys(e.reponses ?? {}), attendus: attendusEvenement(p).length } : {}),
  };
}
