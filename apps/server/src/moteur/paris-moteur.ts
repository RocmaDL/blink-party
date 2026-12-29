// Paris sur le dé des autres (docs/superpowers/specs/2026-12-23-paris-sur-le-de.md). Ils s’ouvrent avec le tour d’un joueur et
// se ferment à son lancer ; le dé attend jusqu’à `paris_min` ceux qui n’ont pas encore répondu. Ils se règlent une fois le dé
// arrêté à la télé : aucun téléphone ne donne le résultat avant elle. Un bot ne parie pas.
import { CHOIX_PARI, allongeSerie, dureeMs, gainPari, pariGagnant, type BaremePari, type ChoixPari, type IdJoueur, type PariPrive } from "@blink/shared";
import { verserSansScene } from "./citerne-moteur.js";
import { ErreurJeu } from "./erreurs.js";
import { deCommun } from "./evenements-effets.js";
import { presenterNotionSiNouvelle } from "./notions.js";
import { aDejaParieDAvance, parisOuverts } from "./paris-avance-moteur.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

/** « Tom mise tout » ne s’annonce qu’à partir de tant de pièces. */
const TOUT_ANNONCE_MIN = 5;

export function baremeParis(p: Partie): BaremePari {
  const r = p.reglages.paris;
  return { surTranche: r.sur_tranche, moitieFois: r.moitie_fois, chiffreFois: r.chiffre_fois, serieDes: r.serie_des, serieBonus: r.serie_bonus };
}

/** Qui peut parier sur le dé du joueur actif : tous les humains de la table, sauf lui. */
function parieurs(p: Partie): JoueurEtat[] {
  return p.actifs().filter((j) => !j.estBot && j.id !== p.s.joueurActifId);
}

/** Pas de pari avant leur palier, ni si la valeur du dé est déjà connue (« Un dé pour tous »). */
function parisPossibles(p: Partie): boolean {
  return parisOuverts(p) && deCommun(p) === null && parieurs(p).length > 0;
}

/**
 * Début du tour d’un joueur : les paris s’ouvrent pendant l’annonce. La toute première fois, la télé explique d’abord la règle :
 * ils ne s’ouvrent qu’après, avec l’étape « choix » (`ouvrirParis`), pour ne pas faire regarder deux écrans.
 */
export function annoncerParis(p: Partie): void {
  p.s.paris = null;
  if (parisPossibles(p) && presenterNotionSiNouvelle(p, "paris") === 0) ouvrirParis(p);
}

export function ouvrirParis(p: Partie): void {
  if (p.s.paris || !parisPossibles(p)) return;
  p.s.paris = { ouvertsA: p.horloge.maintenant(), ferme: false, rendu: false, mises: {}, passes: [], resultats: null };
  p.signaler();
}

/** Temps (ms) que le dé doit encore laisser aux paris : 0 dès que tous ceux qui sont là ont parié (d’avance compris) ou passé. */
export function attenteParisMs(p: Partie): number {
  const paris = p.s.paris;
  if (!paris || paris.ferme) return 0;
  const attendus = parieurs(p).some((j) => j.connecte && !paris.mises[j.id] && !paris.passes.includes(j.id) && !aDejaParieDAvance(p, j));
  return attendus ? Math.max(0, paris.ouvertsA + dureeMs("paris_min") - p.horloge.maintenant()) : 0;
}

function exigerParisOuverts(p: Partie, j: JoueurEtat): NonNullable<Partie["s"]["paris"]> {
  const paris = p.s.paris;
  if (p.s.phase !== "tour_joueur" || !paris || j.estBot) throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de parier.");
  if (j.id === p.s.joueurActifId) throw new ErreurJeu("hors_phase", "On ne parie pas sur son propre dé.");
  if (paris.ferme) throw new ErreurJeu("hors_phase", "Trop tard, le dé est parti.");
  return paris;
}

export function estChoixPari(v: unknown): v is ChoixPari {
  return typeof v === "string" && (CHOIX_PARI as readonly string[]).includes(v);
}

export function parier(p: Partie, j: JoueurEtat, choix: ChoixPari, mise: number): void {
  const paris = exigerParisOuverts(p, j);
  const offert = j.pieces === 0;
  const { surTranche } = baremeParis(p);
  if (!offert && (!Number.isInteger(mise) || mise < 1)) throw new ErreurJeu("message_invalide", "Mise au moins 1 pièce.");
  if (!offert && mise > j.pieces) throw new ErreurJeu("pas_assez_de_pieces", "Tu n’as pas assez de pièces.");
  if (choix === "sur" && (offert || mise < surTranche)) throw new ErreurJeu("pas_assez_de_pieces", `Ce pari demande ${surTranche} pièces au moins.`);
  paris.mises[j.id] = offert ? { choix, mise: 1, offert: true } : { choix, mise };
  paris.passes = paris.passes.filter((id) => id !== j.id);
  p.signaler();
}

export function passerPari(p: Partie, j: JoueurEtat): void {
  const paris = exigerParisOuverts(p, j);
  delete paris.mises[j.id];
  if (!paris.passes.includes(j.id)) paris.passes.push(j.id);
  p.signaler();
}

/**
 * Le dé part : plus de pari. Une mise se ramène à ce qui reste (pièces chipées entre-temps). Renvoie de quoi l’annoncer à la
 * télé, ou null s’il n’y a rien en jeu. Dé choisi : le joueur connaît sa valeur, les mises seront rendues.
 */
export function fermerParis(p: Partie, deChoisi: boolean): { tout: { joueurId: IdJoueur; mise: number }[] } | null {
  const paris = p.s.paris;
  if (!paris || paris.ferme) return null;
  paris.ferme = true;
  paris.rendu = deChoisi;
  const tout: { joueurId: IdJoueur; mise: number }[] = [];
  for (const [id, m] of Object.entries(paris.mises)) {
    const j = p.trouver(id);
    if (!j || j.retire) {
      delete paris.mises[id];
      continue;
    }
    if (m.offert) continue;
    if (j.pieces === 0) paris.mises[id] = { choix: m.choix, mise: 1, offert: true };
    else m.mise = Math.min(m.mise, j.pieces);
    if (!paris.mises[id]?.offert && m.mise === j.pieces && m.mise >= TOUT_ANNONCE_MIN) tout.push({ joueurId: id, mise: m.mise });
  }
  if (deChoisi || Object.keys(paris.mises).length === 0) return null;
  return { tout };
}

/** Le dé s’est arrêté à la télé : gains, pertes et séries, d’un seul coup. Sans effet s’il n’y a rien à régler. */
export function reglerParis(p: Partie): void {
  const paris = p.s.paris;
  const face = p.s.joueurActifId ? p.trouver(p.s.joueurActifId)?.tour.valeursDe[0] : undefined;
  if (!paris || !paris.ferme || paris.resultats || face === undefined) return;
  const bareme = baremeParis(p);
  const lignes: { joueurId: IdJoueur; delta: number; pieces: number; serie: number; bonus: number }[] = [];
  let perdu = 0;
  paris.resultats = {};
  for (const [id, m] of Object.entries(paris.mises)) {
    const j = p.trouver(id);
    if (!j) continue;
    if (paris.rendu) {
      paris.resultats[id] = { ...m, rendu: true, gagne: false, delta: 0, bonus: 0 };
      continue;
    }
    const gagne = pariGagnant(m.choix, face);
    let delta = 0;
    let bonus = 0;
    if (gagne) {
      const serie = (j.serieParis ?? 0) + (allongeSerie(m.choix) ? 1 : 0);
      if (allongeSerie(m.choix) && serie >= bareme.serieDes) bonus = bareme.serieBonus;
      j.serieParis = serie;
      delta = gainPari(m.choix, m.mise, bareme) + bonus;
    } else {
      j.serieParis = 0;
      if (!m.offert) delta = -Math.min(m.mise, j.pieces);
      perdu -= delta;
    }
    j.pieces += delta;
    paris.resultats[id] = { ...m, gagne, delta, bonus };
    lignes.push({ joueurId: id, delta, pieces: j.pieces, serie: j.serieParis, bonus });
  }
  const citerne = verserSansScene(p, perdu);
  if (lignes.length > 0) p.evenement({ type: "paris", resultats: lignes, ...(citerne === null ? {} : { citerne }) });
  p.signaler();
}

/** Ce que voit le téléphone d’un parieur, de l’ouverture au joueur suivant. */
export function pariPrive(p: Partie, j: JoueurEtat): PariPrive | null {
  const { paris, joueurActifId, phase } = p.s;
  if (phase !== "tour_joueur" || !paris || !joueurActifId || !parieurs(p).includes(j)) return null;
  return {
    ouvert: !paris.ferme,
    surJoueurId: joueurActifId,
    serie: j.serieParis ?? 0,
    bareme: baremeParis(p),
    mien: paris.mises[j.id] ?? null,
    passe: paris.passes.includes(j.id),
    resultat: paris.resultats?.[j.id] ?? null,
  };
}
