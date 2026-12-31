// Visite d’une attraction (étape « attraction ») : Serre, Lunette, Pie ou Cueillette, une fois la halte acceptée
// (halte-moteur.ts). Elle n’est proposée que si le joueur peut y faire quelque chose, une fois par tour et par attraction, et
// jamais à un absent. Ce que propose chaque attraction est dans src/attractions.
//   arrivée → question → effet montré à la télé → [question suivante : Cueillette] → le pion repart.
import { dureeMs, type AttractionPublique, type IdCase, type OptionAttraction } from "@blink/shared";
import type { ContexteAttraction, ModuleAttraction } from "../attractions/contrat.js";
import { REGISTRE_ATTRACTIONS, attractionDeCase } from "../attractions/index.js";
import { attendreDecision } from "./attente-moteur.js";
import { deplacerBlink, placesBlinkDuQuartier } from "./blink-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { typeCase } from "./evolution-moteur.js";
import { presenterNotion } from "./notions.js";
import type { Partie } from "./partie.js";
import { notionDeLaSerre, peagesPousse } from "./pousses-moteur.js";
import { attendreTele } from "./synchro-tele.js";
import { avancerEtape, entrerEtape, reprendreCourse } from "./tour-joueur.js";
import type { AttractionEtat, JoueurEtat } from "./types.js";

function contexte(p: Partie, j: JoueurEtat, halte: AttractionEtat | null): ContexteAttraction {
  return {
    api: p.api,
    reglages: p.reglages.attractions,
    joueur: j,
    halte,
    peagesPousse: peagesPousse(p),
    placesBlink: (quartier) => placesBlinkDuQuartier(p, quartier),
    deplacerBlink: (vers) => deplacerBlink(p, vers),
  };
}

/** L’attraction de cette case que le joueur n’a pas encore vue ce tour-ci, ou null. Une attraction fermée n’existe pas. */
export function attractionAVisiter(p: Partie, j: JoueurEtat, caseId: IdCase): ModuleAttraction | null {
  if (!p.reglages.attractions.actif) return null;
  const m = attractionDeCase(typeCase(p, caseId));
  return m && !j.tour.attractions.includes(m.id) ? m : null;
}

/** Le joueur peut-il y faire quelque chose maintenant ? Sinon le pion passe sans s’arrêter. */
export function halteAttraction(p: Partie, j: JoueurEtat, caseId: IdCase): boolean {
  const m = attractionAVisiter(p, j, caseId);
  return m !== null && optionsAttraction(p, j, m).some((o) => o.disponible);
}

/** Ce que cette attraction proposerait au joueur s’il entrait. */
export function optionsAttraction(p: Partie, j: JoueurEtat, m: ModuleAttraction): OptionAttraction[] {
  return m.options(contexte(p, j, null));
}

export function entrerAttraction(p: Partie, j: JoueurEtat, m: ModuleAttraction): void {
  entrerEtape(p, "attraction");
  const avant = p.s.compteurEvenements;
  j.tour.attractions.push(m.id);
  const halte: AttractionEtat = { id: m.id, ouverte: false, encore: false, options: [] };
  p.s.attraction = halte;
  halte.options = m.options(contexte(p, j, halte));
  p.evenement({ type: "attraction", joueurId: j.id, attraction: m.id, caseId: j.position ?? "" });
  presenterNotion(p, m.id === "serre" ? notionDeLaSerre(p) : m.id);
  p.signaler();
  // La question ne s’ouvre qu’une fois l’arrivée jouée à la télé, et l’astuce lue s’il y en a une : un écran à la fois.
  attendreTele(p, p.idsDepuis(avant), dureeMs("attraction_arrivee"), () => poserQuestion(p));
}

function poserQuestion(p: Partie): void {
  const halte = p.s.attraction;
  if (!halte) return;
  halte.ouverte = true;
  halte.encore = false;
  attendreDecision(p);
}

/** Après l’effet : la Cueillette repose sa question, les autres laissent repartir le pion. */
export function suiteAttraction(p: Partie): void {
  if (p.s.attraction?.encore) poserQuestion(p);
  else reprendreCourse(p);
}

/** Réponse du joueur. `passer` est toujours permis ; il vaut la réponse par défaut (garder un panier plein). */
export function repondreAttraction(p: Partie, j: JoueurEtat, id: string): void {
  if (p.s.phase !== "tour_joueur" || p.s.joueurActifId !== j.id) throw new ErreurJeu("pas_ton_tour", "Ce n’est pas ton tour.");
  const halte = p.s.attraction;
  const m = halte ? REGISTRE_ATTRACTIONS.get(halte.id) : undefined;
  if (p.s.etape !== "attraction" || !halte?.ouverte || !m) throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de répondre.");
  const ctx = contexte(p, j, halte);
  const options = m.options(ctx);
  const voulue = id === "passer" ? (m.parDefaut?.(ctx) ?? null) : id;
  const choix = options.find((o) => o.id === voulue);
  if (voulue !== null && !choix) throw new ErreurJeu("option_inconnue", "Cette réponse n’est pas proposée.");
  if (choix && !choix.disponible) throw new ErreurJeu("option_refusee", `${choix.raison ?? "Impossible pour l’instant"}.`);

  halte.ouverte = false;
  halte.options = options; // ce que montre la télé pendant l’effet : l’offre d’avant la réponse
  p.annulerMinuteurs();
  p.signaler();
  if (!choix) {
    reprendreCourse(p);
    return;
  }
  const avant = p.s.compteurEvenements;
  const suite = m.choisir(ctx, choix);
  halte.encore = suite.encore === true;
  attendreTele(p, p.idsDepuis(avant), suite.dureeMs, () => avancerEtape(p));
}

/** Question ouverte pour ce joueur ? */
export function attractionOuverte(p: Partie, j: JoueurEtat): boolean {
  return p.s.phase === "tour_joueur" && p.s.etape === "attraction" && p.s.joueurActifId === j.id && !!p.s.attraction?.ouverte;
}

/** Réponse d’un bot à la question ouverte. */
export function choixBotAttraction(p: Partie, bot: JoueurEtat): string {
  const halte = p.s.attraction;
  const m = halte ? REGISTRE_ATTRACTIONS.get(halte.id) : undefined;
  if (!halte || !m) return "passer";
  const ctx = contexte(p, bot, halte);
  const options = m.options(ctx).filter((o) => o.disponible);
  return options.length > 0 ? m.bot(ctx, options, p.botRng) : "passer";
}

/** Vue de la halte, la même pour tous (comme la Station). */
export function attractionPublique(p: Partie): AttractionPublique | null {
  const halte = p.s.attraction;
  const id = p.s.joueurActifId;
  const m = halte ? REGISTRE_ATTRACTIONS.get(halte.id) : undefined;
  if (p.s.phase !== "tour_joueur" || p.s.etape !== "attraction" || !halte || !m || !id) return null;
  const ctx = contexte(p, p.joueur(id), halte);
  return {
    id: m.id,
    joueurId: id,
    nom: m.nom,
    consigne: m.consigne(ctx),
    options: halte.ouverte ? m.options(ctx) : halte.options,
    ...(m.id === "cueillette" ? { cueillette: { panier: halte.panier ?? 0, cueillies: halte.cueillies ?? 0, pommes: p.reglages.attractions.cueillette.pommes } } : {}),
    finA: null,
  };
}
