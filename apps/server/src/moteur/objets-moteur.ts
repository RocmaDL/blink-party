// Phase objets et dé : utilisation des objets, dé, résolution en trois couches (game-design/01 et 04).
import type { IdJoueur, IdObjet } from "@blink/shared";
import { OBJETS } from "@blink/shared";
import { REGISTRE_OBJETS } from "../objets/index.js";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

const OBJETS_PAR_TOUR_MAX = 2;

export function fenetreObjetsOuverte(p: Partie): boolean {
  return p.s.phase === "objets_de" && p.s.fenetreObjetsFinA !== null && p.horloge.maintenant() < p.s.fenetreObjetsFinA;
}

/** Cibles valides pour un objet : joueurs actifs, autres que soi, ni en veille. */
export function ciblesPossibles(p: Partie, j: JoueurEtat): IdJoueur[] {
  return p.actifs().filter((c) => c.id !== j.id && c.position !== null && !p.estVeille(c)).map((c) => c.id);
}

/** Objets que le joueur peut encore jouer maintenant. */
export function objetsUtilisables(p: Partie, j: JoueurEtat): IdObjet[] {
  if (!fenetreObjetsOuverte(p) || j.tour.utilisations.length >= OBJETS_PAR_TOUR_MAX) return [];
  const dejaJoues = new Set(j.tour.utilisations.map((u) => u.objet));
  const uniques = [...new Set(j.inventaire)];
  return uniques.filter((o) => !dejaJoues.has(o) && REGISTRE_OBJETS.has(o) && p.reglages.objets[o]?.actif !== false);
}

export function lancerDe(p: Partie, j: JoueurEtat): void {
  if (p.s.phase !== "objets_de") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment de lancer le dé.");
  if (j.tour.de !== null) throw new ErreurJeu("de_deja_lance", "Tu as déjà lancé ton dé.");
  j.tour.de = p.rng.entier(1, p.reglages.des.faces);
  j.tour.ciblePendante = null;
  verifierFermetureObjetsDe(p);
}

export function marquerPret(p: Partie, j: JoueurEtat): void {
  if (p.s.phase !== "objets_de") throw new ErreurJeu("hors_phase", "Ce n’est pas le moment d’être prêt.");
  if (j.tour.de === null) throw new ErreurJeu("de_non_lance", "Lance d’abord ton dé.");
  j.tour.pret = true;
  j.tour.ciblePendante = null;
  verifierFermetureObjetsDe(p);
}

function estPret(p: Partie, j: JoueurEtat): boolean {
  return j.tour.de !== null && (j.tour.pret || objetsUtilisables(p, j).length === 0);
}

/** Ferme la phase plus tôt si tous les joueurs connectés ont lancé leur dé et n’ont plus rien à jouer. */
export function verifierFermetureObjetsDe(p: Partie): void {
  if (p.s.phase !== "objets_de") return;
  const concernes = p.actifs().filter((j) => j.connecte || j.estBot);
  if (concernes.length === 0) return;
  if (concernes.every((j) => estPret(p, j))) {
    p.annulerMinuteurs();
    finObjetsDe(p);
  }
}

/** Fin de la phase : le dé des absents et des inactifs se lance tout seul (US-17, US-39). */
export function finObjetsDe(p: Partie): void {
  for (const j of p.joueursEnPriorite()) {
    if (j.tour.de === null) j.tour.de = p.rng.entier(1, p.reglages.des.faces);
  }
  p.s.fenetreObjetsFinA = null;
  p.aller("revelation");
}

export function utiliserObjet(
  p: Partie,
  j: JoueurEtat,
  action: { objet: IdObjet; cible?: IdJoueur; valeur?: number },
): void {
  if (p.s.phase !== "objets_de") throw new ErreurJeu("hors_phase", "Les objets ne s’utilisent que pendant la phase objets et dé.");
  if (!fenetreObjetsOuverte(p)) throw new ErreurJeu("fenetre_fermee", "La fenêtre des objets est fermée.");
  const module = REGISTRE_OBJETS.get(action.objet);
  if (!module || !(OBJETS as readonly string[]).includes(action.objet) || p.reglages.objets[action.objet]?.actif === false) {
    throw new ErreurJeu("objet_inconnu", "Cet objet n’existe pas.");
  }
  if (!j.inventaire.includes(action.objet)) throw new ErreurJeu("objet_absent", "Tu n’as pas cet objet.");
  if (j.tour.utilisations.length >= OBJETS_PAR_TOUR_MAX) throw new ErreurJeu("limite_objets", "Tu as déjà utilisé 2 objets ce tour-ci.");
  if (j.tour.utilisations.some((u) => u.objet === action.objet)) throw new ErreurJeu("objet_deja_utilise", "Tu as déjà utilisé cet objet ce tour-ci.");

  let cible: JoueurEtat | null = null;
  if (module.cible === "joueur") {
    if (action.cible === undefined) {
      // Deuxième étape : le téléphone choisit la cible parmi celles proposées.
      j.tour.ciblePendante = action.objet;
      return;
    }
    if (!ciblesPossibles(p, j).includes(action.cible)) {
      throw new ErreurJeu("cible_invalide", "Cette cible n’est pas valide : choisis un autre joueur.");
    }
    cible = p.joueur(action.cible);
  }
  const valeur = typeof action.valeur === "number" ? action.valeur : null;
  const erreur = module.valider?.({ api: p.api, utilisateur: j, cible, valeur });
  if (erreur) throw new ErreurJeu("objet_invalide", erreur);

  j.inventaire.splice(j.inventaire.indexOf(action.objet), 1);
  j.tour.ciblePendante = null;
  p.s.compteurUtilisations += 1;
  j.tour.utilisations.push({ objet: action.objet, cible: cible?.id ?? null, valeur, ordre: p.s.compteurUtilisations });
  j.stats.objetsUtilises += 1;
  if (cible) j.stats.objetsContreAutre += 1;
  p.signaler();
  verifierFermetureObjetsDe(p);
}

/**
 * Résolution des objets à la révélation, en trois couches : protections, ciblages, déplacement. Dans une couche,
 * ordre de priorité (le dernier du classement d’abord). Un objet bloqué par un Bouclier est consommé.
 */
export function resoudreObjets(p: Partie): void {
  const priorite = new Map(p.s.ordrePriorite.map((id, i) => [id, i]));
  const toutes = p.s.joueurs.flatMap((j) => j.tour.utilisations.map((u) => ({ j, u })));
  for (const couche of [1, 2, 3] as const) {
    const liste = toutes
      .filter(({ u }) => REGISTRE_OBJETS.get(u.objet)?.couche === couche)
      .sort((a, b) => (priorite.get(a.j.id) ?? 99) - (priorite.get(b.j.id) ?? 99) || a.u.ordre - b.u.ordre);
    for (const { j, u } of liste) {
      const module = REGISTRE_OBJETS.get(u.objet);
      if (!module) continue;
      const cible = u.cible ? p.joueur(u.cible) : null;
      const ctx = { api: p.api, utilisateur: j, cible, valeur: u.valeur };
      if (cible && module.bloqueParBouclier !== false && !p.api.passeBouclier(cible.id)) {
        p.evenement({
          type: "objet_utilise",
          joueurId: j.id,
          objet: u.objet,
          cible: cible.id,
          effet: `Le bouclier de ${cible.pseudo} annule ${module.nom}.`,
        });
        continue;
      }
      module.appliquer(ctx);
      p.evenement({
        type: "objet_utilise",
        joueurId: j.id,
        objet: u.objet,
        ...(cible ? { cible: cible.id } : {}),
        effet: module.effet(ctx),
      });
    }
  }
}

/**
 * Valeur finale du dé : Dé choisi remplace la valeur, Dé double ajoute un second dé, l’Ancre divise le total
 * par 2 (arrondi au supérieur, minimum 1).
 */
export function calculerDes(p: Partie): void {
  const faces = p.reglages.des.faces;
  for (const j of p.joueursEnPriorite()) {
    const m = j.tour.modif;
    const premier = m.deChoisi ?? j.tour.de ?? p.rng.entier(1, faces);
    const valeurs = [premier];
    if (m.deDouble) valeurs.push(p.rng.entier(1, faces));
    let total = valeurs.reduce((a, b) => a + b, 0);
    if (m.ancre) total = Math.max(1, Math.ceil(total / 2));
    j.tour.deFinal = total;
    j.tour.valeursDe = valeurs;
    p.evenement({ type: "de", joueurId: j.id, valeurs, total });
  }
}
