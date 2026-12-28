// Phase « introduction » (entre le lobby et le dé d’ordre) : règles, « Tous prêts ? », visite guidée du plateau.
//   regles  : `intro_regles` (20 s), calque de règles sur la télé et résumé sur les téléphones ;
//   prets   : jusqu’à `intro_prets_max` (30 s), chaque humain appuie sur « Je suis prêt » (`intro:pret`) ; l’étape finit
//             dès que tous les humains connectés sont prêts (les bots et les absents comptent prêts) ;
//   visite  : un seul lot de trois événements `scene` « visite_plateau » (un par partie, `visite_partie` secondes
//             chacun), joués par Godot ; le serveur attend la télé 3 × `visite_partie` au plus.
// Le Capitaine peut passer l’introduction à tout moment (`intro:passer`) : on passe au dé d’ordre, et Godot interrompt
// la visite dès que la phase n’est plus « introduction ».
// Reprise après redémarrage : `entrerPhase` rejoue l’entrée de la phase, donc l’introduction reprend à l’étape
// « regles » (le point de reprise est pris à l’entrée de la phase).
import { dureeMs, type IdJoueur } from "@blink/shared";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import { attendreTele } from "./synchro-tele.js";
import type { JoueurEtat } from "./types.js";

/** Nombre de parties de la visite guidée (contrat : 3 événements). */
export const PARTIES_VISITE = 3;

export function entrerIntroduction(p: Partie): void {
  p.s.intro = { etape: "regles", appuis: [] };
  p.minuterPhase(dureeMs("intro_regles"), () => entrerPrets(p));
}

function entrerPrets(p: Partie): void {
  p.annulerMinuteurs();
  p.s.intro = { etape: "prets", appuis: p.s.intro?.appuis ?? [] };
  p.minuterPhase(dureeMs("intro_prets_max"), () => entrerVisite(p));
  p.signaler();
  verifierPrets(p);
}

function entrerVisite(p: Partie): void {
  p.annulerMinuteurs();
  p.s.intro = { etape: "visite", appuis: p.s.intro?.appuis ?? [] };
  const partieMs = dureeMs("visite_partie");
  const ids: string[] = [];
  for (let k = 1; k <= PARTIES_VISITE; k++) {
    ids.push(p.evenement({ type: "scene", nom: "visite_plateau", dureeMs: partieMs, donnees: { partie: k, total: PARTIES_VISITE } }));
  }
  const total = PARTIES_VISITE * partieMs;
  p.s.phaseFinA = p.horloge.maintenant() + total;
  attendreTele(p, ids, total, () => p.aller("ordre_passage"));
  p.signaler();
}

/** Joueurs dont on attend le « prêt » : humains présents dans la partie, connectés, avec un profil validé. */
function attendus(p: Partie): JoueurEtat[] {
  return p.s.joueurs.filter((j) => !j.estBot && !j.retire && j.profilValide && j.connecte);
}

/** Joueurs comptés prêts (bots, absents, profils pas encore validés, humains qui ont appuyé), pour l’affichage. */
export function joueursPrets(p: Partie): IdJoueur[] {
  const appuis = p.s.intro?.appuis ?? [];
  return p.s.joueurs
    // même règle que `attendus` : qui n’est pas attendu (bot, absent, profil pas encore validé) compte prêt
    .filter((j) => !j.retire && (j.estBot || !j.connecte || !j.profilValide || appuis.includes(j.id)))
    .map((j) => j.id);
}

/** Termine l’étape « prets » dès que plus aucun humain connecté n’est attendu. */
export function verifierPrets(p: Partie): void {
  const intro = p.s.intro;
  if (p.s.phase !== "introduction" || intro?.etape !== "prets") return;
  if (attendus(p).every((j) => intro.appuis.includes(j.id))) entrerVisite(p);
}

/** « Je suis prêt » d’un humain, pendant l’étape « Tous prêts ? ». Sans effet s’il a déjà appuyé. */
export function marquerPret(p: Partie, j: JoueurEtat): void {
  const intro = p.s.intro;
  // Appui tardif (la visite a commencé, ou le Capitaine a passé l’introduction) : sans effet, sans erreur à l’écran.
  if ((p.s.phase === "introduction" && intro?.etape === "visite") || p.s.phase === "ordre_passage") return;
  if (p.s.phase !== "introduction" || intro?.etape !== "prets") {
    throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de dire que tu es prêt.");
  }
  if (j.estBot || j.retire) throw new ErreurJeu("pas_joueur", "Seul un joueur peut faire ça.");
  if (!intro.appuis.includes(j.id)) intro.appuis.push(j.id);
  p.signaler();
  verifierPrets(p);
}

/** Le Capitaine passe l’introduction (toutes les étapes) : direction le dé d’ordre. */
export function passerIntroduction(p: Partie): void {
  if (p.s.phase !== "introduction") throw new ErreurJeu("hors_phase", "L’introduction n’est pas en cours.");
  p.aller("ordre_passage");
}
