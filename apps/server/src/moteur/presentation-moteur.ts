// Films de présentation (@blink/shared, presentations.json) : but du jeu, boutique, règle de chaque mini-jeu. La télé
// joue le film, les téléphones montrent le titre, le résumé et « Passer ». On passe à la suite dès que :
//   - tous les humains connectés ont voté « Passer » (un départ recompte les votes) ;
//   - la télé dit que le film est fini (`tele:presentation`) ;
//   - le délai de secours est écoulé : durée du film + 3 s. Sans film à montrer (fichier absent, aucune télé), c’est le
//     temps de lire le résumé.
// La partie n’attend donc jamais personne. Chaque film passe une seule fois par partie.
//
// L’état (`EtatMoteur.presentation`) est du JSON simple ; la suite à jouer et le minuteur vivent dans
// `Partie.presentationEnCours`. Après un redémarrage, l’entrée de la phase est rejouée et relance le film.
import { PRESENTATIONS, type IdJoueur, type PresentationPublique } from "@blink/shared";
import type { Minuteur } from "./horloge.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

/** Marge laissée à la télé après la fin prévue du film (chargement, début en retard). */
export const MARGE_FILM_MS = 3000;

const LECTURE_BASE_MS = 2000;
const LECTURE_PAR_MOT_MS = 350;
const LECTURE_MAX_MS = 12_000;

/** Ce qui attend la fin du film, hors état sérialisé. */
export interface PresentationEnCours {
  suite: () => void;
  minuteur: Minuteur | null;
}

/** Temps de lire le résumé, quand il n’y a pas de film à regarder. */
export function lectureResumeMs(resume: string): number {
  const mots = resume.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(LECTURE_MAX_MS, LECTURE_BASE_MS + mots * LECTURE_PAR_MOT_MS);
}

/** Humains dont le vote « Passer » compte : au téléphone maintenant, avec un profil. Les bots et les absents ne comptent pas. */
export function votantsPassage(p: Partie): JoueurEtat[] {
  return p.s.joueurs.filter((j) => !j.estBot && j.connecte && !j.retire && j.profilValide);
}

export function clePresentation(id: string): string {
  return `presentation:${id}`;
}

export function dejaPresente(p: Partie, cle: string): boolean {
  return p.s.presentationsVues?.includes(cle) ?? false;
}

/** Retient un film vu (ou un entraînement joué), y compris dans le point de reprise : un redémarrage ne le rejoue pas. */
export function noterPresente(p: Partie, cle: string): void {
  if (dejaPresente(p, cle)) return;
  p.s.presentationsVues = [...(p.s.presentationsVues ?? []), cle];
  p.modifierPointReprise((e) => {
    if (!e.presentationsVues?.includes(cle)) e.presentationsVues = [...(e.presentationsVues ?? []), cle];
  });
}

/** Vrai si `jouerPresentation` montrerait quelque chose : film connu, pas encore vu, et quelqu’un pour le regarder. */
export function presentationAJouer(p: Partie, id: string): boolean {
  return Object.hasOwn(PRESENTATIONS, id) && !dejaPresente(p, id) && (p.nbTeles > 0 || votantsPassage(p).length > 0);
}

/**
 * Joue le film `id`, puis appelle `suite` (une seule fois, dans une transaction du moteur). `suite` est appelée tout de
 * suite s’il n’y a rien à montrer : film inconnu, déjà vu dans cette partie, ou personne pour le regarder. À appeler
 * pendant une phase, sans autre minuteur en cours : changer de phase abandonne le film sans appeler `suite`.
 */
export function jouerPresentation(p: Partie, id: string, suite: () => void): void {
  if (!presentationAJouer(p, id)) {
    suite();
    return;
  }
  p.presentationEnCours?.minuteur?.annuler();
  p.presentationEnCours = { suite, minuteur: null };
  p.s.presentation = { id, passes: [], finA: 0 };
  p.s.phaseFinA = null;
  programmerFin(p, dureeAttenteMs(p, id));
  p.signaler();
}

/** Avec une télé : le film et sa marge. Sans télé : le temps de lire le résumé sur son téléphone. */
function dureeAttenteMs(p: Partie, id: string): number {
  const film = PRESENTATIONS[id];
  if (!film) return 0;
  return p.nbTeles > 0 ? film.dureeMs + MARGE_FILM_MS : lectureResumeMs(film.resume);
}

function programmerFin(p: Partie, ms: number): void {
  const en = p.presentationEnCours;
  const film = p.s.presentation;
  if (!en || !film) return;
  en.minuteur?.annuler();
  film.finA = p.horloge.maintenant() + ms;
  en.minuteur = p.planifier(ms, () => {
    if (p.presentationEnCours === en) terminerPresentation(p);
  });
}

/** Termine le film en cours et enchaîne. Rend `false` s’il n’y en avait pas. */
export function terminerPresentation(p: Partie): boolean {
  const film = p.s.presentation;
  const en = p.presentationEnCours;
  if (!film) return false;
  en?.minuteur?.annuler();
  p.s.presentation = null;
  p.presentationEnCours = null;
  noterPresente(p, film.id);
  p.signaler();
  en?.suite();
  return true;
}

/** Abandonne le film sans jouer la suite : la phase change, ou l’état est remplacé. */
export function oublierPresentation(p: Partie): void {
  p.presentationEnCours?.minuteur?.annuler();
  p.presentationEnCours = null;
  p.s.presentation = null;
}

/** Vrai quand tous les votants ont dit « Passer ». Sans votant, personne ne décide : le film va à son terme. */
export function toutLeMondePasse(votants: readonly JoueurEtat[], passes: readonly IdJoueur[]): boolean {
  return votants.length > 0 && votants.every((j) => passes.includes(j.id));
}

/** Vote « Passer » d’un joueur. Rend `false` si `cle` ne désigne pas le film en cours (appui tardif : rien ne se passe). */
export function voterPresentation(p: Partie, j: JoueurEtat, cle: string): boolean {
  const film = p.s.presentation;
  if (!film || cle !== clePresentation(film.id)) return false;
  if (!film.passes.includes(j.id) && votantsPassage(p).includes(j)) film.passes.push(j.id);
  p.signaler();
  recompterPresentation(p);
  return true;
}

/** Après un départ, un retour ou une reprise : le film s’arrête si plus personne ne veut le voir, ou s’il est fini. */
export function recompterPresentation(p: Partie): void {
  const film = p.s.presentation;
  if (!film || p.enPause) return;
  if (film.finie || toutLeMondePasse(votantsPassage(p), film.passes)) terminerPresentation(p);
}

/** La télé a fini le film, ou n’a pas pu le lire (message `tele:presentation`). Un autre film que celui en cours est ignoré. */
export function recevoirPresentationTele(p: Partie, id: string, etat: "finie" | "absente"): void {
  const film = p.s.presentation;
  if (!film || film.id !== id) return;
  if (etat === "finie") {
    film.finie = true; // en pause, le film s’arrêtera à la reprise
    recompterPresentation(p);
  } else if (!film.absente) {
    film.absente = true;
    programmerFin(p, lectureResumeMs(PRESENTATIONS[id]?.resume ?? ""));
    p.signaler();
  }
}

/** Une télé arrive alors qu’il n’y en avait plus : elle joue le film depuis le début, on lui en laisse le temps. */
export function presentationTeleArrivee(p: Partie): void {
  const film = p.s.presentation;
  if (!film || p.nbTeles !== 1) return;
  film.absente = false;
  programmerFin(p, dureeAttenteMs(p, film.id));
  p.signaler();
}

export function presentationPublique(p: Partie): PresentationPublique | null {
  const film = p.s.presentation;
  const contenu = film ? PRESENTATIONS[film.id] : undefined;
  if (!film || !contenu) return null;
  const votants = votantsPassage(p).map((j) => j.id);
  return {
    id: film.id,
    titre: contenu.titre,
    resume: contenu.resume,
    finA: film.finA,
    cle: clePresentation(film.id),
    passes: film.passes.filter((id) => votants.includes(id)),
    attendus: votants.length,
  };
}
