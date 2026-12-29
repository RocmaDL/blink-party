// Objets (game-design/04) en tour par tour : un joueur n’utilise un objet que pendant l’étape « choix » de son
// propre tour, avant son dé ; l’effet est appliqué tout de suite (plus de couches de résolution simultanée).
import type { IdJoueur, IdObjet } from "@blink/shared";
import { OBJETS, dureeMs } from "@blink/shared";
import { REGISTRE_OBJETS } from "../objets/index.js";
import { ErreurJeu } from "./erreurs.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

const OBJETS_PAR_TOUR_MAX = 2;

/** Vrai pendant l’étape « choix » du joueur actif, tant que son dé n’est pas lancé. */
export function fenetreObjetsOuverte(p: Partie, j: JoueurEtat): boolean {
  return p.s.phase === "tour_joueur" && p.s.joueurActifId === j.id && p.s.etape === "choix" && j.tour.de === null && !j.tour.lancerDemande;
}

/** Cibles valides pour un objet : joueurs actifs, autres que soi, ni en veille. */
export function ciblesPossibles(p: Partie, j: JoueurEtat): IdJoueur[] {
  return p.actifs().filter((c) => c.id !== j.id && c.position !== null && !p.estVeille(c)).map((c) => c.id);
}

/** Objets que le joueur peut encore jouer maintenant. */
export function objetsUtilisables(p: Partie, j: JoueurEtat): IdObjet[] {
  if (!fenetreObjetsOuverte(p, j) || j.tour.utilisations.length >= OBJETS_PAR_TOUR_MAX) return [];
  const dejaJoues = new Set(j.tour.utilisations.map((u) => u.objet));
  const uniques = [...new Set(j.inventaire)];
  return uniques.filter((o) => {
    const module = REGISTRE_OBJETS.get(o);
    if (!module || dejaJoues.has(o) || p.reglages.objets[o]?.actif === false) return false;
    return !module.jouable?.({ api: p.api, utilisateur: j });
  });
}

export function utiliserObjet(
  p: Partie,
  j: JoueurEtat,
  action: { objet: IdObjet; cible?: IdJoueur; valeur?: number },
): void {
  if (p.s.phase !== "tour_joueur") throw new ErreurJeu("hors_phase", "Les objets ne s’utilisent que pendant ton tour.");
  if (p.s.joueurActifId !== j.id) throw new ErreurJeu("pas_ton_tour", "Ce n’est pas ton tour.");
  if (!fenetreObjetsOuverte(p, j)) throw new ErreurJeu("fenetre_fermee", "Les objets s’utilisent au début de ton tour, avant le dé.");
  const module = REGISTRE_OBJETS.get(action.objet);
  if (!module || !(OBJETS as readonly string[]).includes(action.objet) || p.reglages.objets[action.objet]?.actif === false) {
    throw new ErreurJeu("objet_inconnu", "Cet objet n’existe pas.");
  }
  if (!j.inventaire.includes(action.objet)) throw new ErreurJeu("objet_absent", "Tu n’as pas cet objet.");
  if (j.tour.utilisations.length >= OBJETS_PAR_TOUR_MAX) throw new ErreurJeu("limite_objets", "Tu as déjà utilisé 2 objets ce tour-ci.");
  if (j.tour.utilisations.some((u) => u.objet === action.objet)) throw new ErreurJeu("objet_deja_utilise", "Tu as déjà utilisé cet objet ce tour-ci.");

  const empechement = module.jouable?.({ api: p.api, utilisateur: j });
  if (empechement) throw new ErreurJeu("objet_invalide", empechement);

  let cible: JoueurEtat | null = null;
  if (module.cible === "joueur") {
    if (action.cible === undefined) {
      // Deuxième étape : le téléphone choisit la cible parmi celles proposées.
      j.tour.ciblePendante = action.objet;
      return;
    }
    if (!ciblesPossibles(p, j).includes(action.cible)) {
      throw new ErreurJeu("cible_invalide", "Cette cible n’est pas valide : choisis un autre joueur.");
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

  const avant = p.s.compteurEvenements;
  const ctx = { api: p.api, utilisateur: j, cible, valeur };
  if (cible && module.bloqueParBouclier !== false && !p.api.passeBouclier(cible.id)) {
    // Un objet bloqué par un Bouclier est consommé.
    p.evenement({
      type: "objet_utilise",
      joueurId: j.id,
      objet: action.objet,
      cible: cible.id,
      effet: `Le bouclier de ${cible.pseudo} annule ${module.nom}.`,
    });
  } else {
    module.appliquer(ctx);
    p.evenement({
      type: "objet_utilise",
      joueurId: j.id,
      objet: action.objet,
      ...(cible ? { cible: cible.id } : {}),
      effet: module.effet(ctx),
    });
  }
  const ids = p.idsDepuis(avant);
  j.tour.evenementsChoix.push(...ids);
  j.tour.evenementsChoixFinA = Math.max(p.horloge.maintenant(), j.tour.evenementsChoixFinA ?? 0) + ids.length * dureeMs("effet_case");
  p.signaler();
}
