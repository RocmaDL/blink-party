// Ce que décide un faux joueur : sa réponse à chaque demande du serveur (`EtatPrive.actionAttendue`), et ses paris. Rien ici ne
// sait si la partie passe par le réseau (index.ts) ou tourne dans ce processus (partie-rapide.ts).
import {
  CHOIX_PARI,
  MISE_COMBINE_MAX,
  PLATEAU_ANNEAU_NAVETTES,
  PLATEAU_POTAGER_SATURNE,
  SELECTIONS_MAX,
  TICKETS_MAX,
  type ActionAttendue,
  type ActionJoueur,
  type ChoixPari,
  type EtatPrive,
  type EtatPublic,
  type IdCase,
  type IdObjet,
  type SelectionPari,
} from "@blink/shared";

/** Hasard du joueur (`Alea` du serveur : même graine, mêmes choix). */
export interface Hasard {
  suivant(): number;
  entier(min: number, max: number): number;
  choisir<T>(liste: readonly T[]): T;
}

/** Une demande que ce fichier ne connaît pas : le plateau n’a plus de délai, la partie s’arrêterait là. C’est une anomalie. */
export class DemandeInconnue extends Error {}

/** Pièces que le joueur garde en poche tant qu’il n’a pas de quoi payer un Blink. */
const RESERVE = 8;

/** Nombre de cases d’une case au Blink, comme on le compte sur la carte (sans les navettes, qui ouvrent et ferment). */
function casesJusquAuBlink(etat: EtatPublic, de: IdCase): number {
  const { liens } = etat.plateau.id === PLATEAU_ANNEAU_NAVETTES.id ? PLATEAU_ANNEAU_NAVETTES : PLATEAU_POTAGER_SATURNE;
  const vues = new Set([de]);
  let bord = [de];
  for (let pas = 0; bord.length > 0; pas++) {
    if (bord.includes(etat.plateau.caseBlink)) return pas;
    bord = [...new Set(liens.filter((l) => l.navette === undefined && bord.includes(l.de)).map((l) => l.vers))].filter((c) => !vues.has(c));
    for (const c of bord) vues.add(c);
  }
  return Infinity;
}

const chance = (h: Hasard, p: number): boolean => h.suivant() < p;

/** Vrai si cette demande attend une réponse (« attente », dé déjà lancé, mini-jeu : non). */
export function demandeReponse(a: ActionAttendue | null | undefined): boolean {
  if (!a) return false;
  if (a.type === "attente" || a.type === "mini_jeu" || a.type === "profil") return false;
  if (a.type === "mon_tour" || a.type === "duel") return !a.deJaLance;
  return true;
}

/** Prix que le joueur veut pouvoir payer après un achat : son Blink s’il en a déjà les moyens, une petite réserve sinon. */
function aGarder(etat: EtatPublic, prive: EtatPrive): number {
  const moi = etat.joueurs.find((j) => j.id === prive.joueurId);
  const prix = moi?.prixBlink ?? etat.plateau.prixBlink;
  return (moi?.pieces ?? 0) >= prix ? prix : RESERVE;
}

/**
 * Les actions qui répondent à la demande en cours, dans l’ordre d’envoi. Vide : rien à répondre. `essai` : combien de fois la
 * même demande est déjà restée sans effet ; à partir de 1, le joueur prend la réponse la plus simple.
 */
export function repondre(etat: EtatPublic, prive: EtatPrive, h: Hasard, essai = 0): ActionJoueur[] {
  const a = prive.actionAttendue;
  if (!a || !demandeReponse(a)) return [];
  const moi = etat.joueurs.find((j) => j.id === prive.joueurId);
  const pieces = moi?.pieces ?? 0;
  const simple = essai > 0;
  switch (a.type) {
    case "de_ordre":
    case "duel":
      return [{ type: "lancer_de" }];
    case "mon_tour": {
      if (!simple && a.objetsUtilisables.length > 0 && chance(h, a.objetsUtilisables.includes("graine") ? 0.8 : 0.4)) {
        const objet: IdObjet = a.objetsUtilisables.includes("graine") ? "graine" : h.choisir(a.objetsUtilisables);
        // Un objet qui vise quelqu’un part sans cible : le serveur répond alors par la demande « cible ».
        return [{ type: "utiliser_objet", objet, ...(objet === "de_choisi" ? { valeur: h.entier(1, 6) } : {}) }];
      }
      return [{ type: "lancer_de" }];
    }
    case "cible":
      return a.ciblesPossibles.length > 0 ? [{ type: "utiliser_objet", objet: a.objet, cible: h.choisir(a.ciblesPossibles) }] : [{ type: "lancer_de" }];
    case "route": {
      if (simple) return [{ type: "choisir_route", direction: a.parDefaut }];
      const permises = a.choix.filter((c) => (c.prix ?? 0) <= pieces);
      // De quoi payer, ou presque : le plus souvent, on va vers le Blink. Sinon, la route proposée d’abord, ou une au hasard.
      const prixBlink = moi?.prixBlink ?? etat.plateau.prixBlink;
      if (pieces >= prixBlink * 0.75 && permises.length > 0 && chance(h, 0.8)) {
        const distance = new Map(permises.map((c) => [c, casesJusquAuBlink(etat, c.direction)]));
        const vers = permises.reduce((x, y) => ((distance.get(y) ?? 0) < (distance.get(x) ?? 0) ? y : x));
        if ((vers.prix ?? 0) === 0 || pieces - (vers.prix ?? 0) >= prixBlink) return [{ type: "choisir_route", direction: vers.direction }];
      }
      if (chance(h, 0.5)) return [{ type: "choisir_route", direction: a.parDefaut }];
      return [{ type: "choisir_route", direction: permises.length > 0 ? h.choisir(permises).direction : a.parDefaut }];
    }
    case "blink":
      return [{ type: "repondre_blink", acheter: !simple && chance(h, 0.92) }];
    case "halte":
      return [{ type: "repondre_halte", entrer: !simple && chance(h, pieces >= RESERVE ? 0.7 : 0.4) }];
    case "station": {
      const garde = aGarder(etat, prive);
      const abordables = a.offres.filter((o) => o.achetable && pieces - o.prix >= garde);
      const regarder: ActionJoueur[] = !simple && a.offres.length > 0 ? [{ type: "station_regarder", objet: h.choisir(a.offres).objet }] : [];
      if (simple || a.achatsRestants <= 0 || abordables.length === 0 || !chance(h, 0.6)) return [...regarder, { type: "station_fermer" }];
      const offre = h.choisir(abordables);
      return [{ type: "station_regarder", objet: offre.objet }, { type: "station_acheter", objet: offre.objet }];
    }
    case "attraction": {
      // Souvent une réponse permise, parfois « passer » : la Cueillette repose sa question tant qu’on continue.
      const permises = a.attraction.options.filter((o) => o.disponible && (o.prix ?? 0) <= pieces);
      return [{ type: "choisir_attraction", option: !simple && permises.length > 0 && chance(h, 0.8) ? h.choisir(permises).id : "passer" }];
    }
    case "evenement":
      return a.options.length > 0 ? [{ type: "repondre_evenement", option: h.choisir(a.options).id }] : [];
    case "objet_gratuit": {
      if (a.inventairePlein) {
        const jeter = prive.inventaire[0];
        if (simple || !jeter || chance(h, 0.5)) return [{ type: "refuser_objet_gratuit" }];
        return [{ type: "choisir_objet_gratuit", objet: h.choisir(a.propositions), jeter }];
      }
      return a.propositions.length > 0 ? [{ type: "choisir_objet_gratuit", objet: h.choisir(a.propositions) }] : [{ type: "refuser_objet_gratuit" }];
    }
    case "attente":
    case "profil":
    case "mini_jeu":
      return [];
    default:
      throw new DemandeInconnue(`Demande inconnue du simulateur : ${JSON.stringify(a)}`);
  }
}

/** Le pari du moment, sur le dé du joueur actif : un pari, « Je passe », ou rien du tout (le dé attend alors `paris_min`). */
export function parierSurLeDe(etat: EtatPublic, prive: EtatPrive, h: Hasard): ActionJoueur | null {
  const pari = prive.pari;
  if (!pari?.ouvert || pari.mien || pari.passe) return null;
  const pieces = etat.joueurs.find((j) => j.id === prive.joueurId)?.pieces ?? 0;
  const envie = h.suivant();
  if (envie < 0.1) return null;
  if (envie < 0.45) return { type: "passer_pari" };
  const choix: ChoixPari = chance(h, 0.6) ? h.choisir(["petit", "grand"] as const) : h.choisir(CHOIX_PARI);
  if (choix === "sur" && pieces < pari.bareme.surTranche) return { type: "passer_pari" };
  if (pieces === 0) return { type: "parier", choix, mise: 1 };
  const plafond = chance(h, 0.05) ? pieces : Math.max(1, Math.min(10, Math.floor(pieces / 3)));
  return { type: "parier", choix, mise: choix === "sur" ? Math.max(pari.bareme.surTranche, plafond) : h.entier(1, plafond) };
}

/** Un ticket d’avance (simple, ou combiné de 2 à 4 dés), ou l’annulation d’un ticket qui peut encore l’être. */
export function parierDAvance(etat: EtatPublic, prive: EtatPrive, h: Hasard): ActionJoueur | null {
  const avance = prive.parisAvance;
  if (!avance) return null;
  const annulable = avance.tickets.find((t) => t.annulable);
  if (annulable && chance(h, 0.12)) return { type: "annuler_pari_avance", id: annulable.id };
  const pieces = (etat.joueurs.find((j) => j.id === prive.joueurId)?.pieces ?? 0) - (avance.engage ?? 0);
  if (pieces < 2 || avance.des.length === 0 || avance.tickets.length >= TICKETS_MAX || !chance(h, 0.3)) return null;
  const nombre = Math.min(avance.des.length, chance(h, 0.5) ? 1 : h.entier(2, SELECTIONS_MAX));
  const restants = [...avance.des];
  const selections: SelectionPari[] = Array.from({ length: nombre }, () => {
    const [de] = restants.splice(h.entier(0, restants.length - 1), 1);
    return { ...(de as SelectionPari), choix: chance(h, 0.75) ? h.choisir(["petit", "grand"] as const) : h.choisir(["1", "2", "3", "4", "5", "6"] as const) };
  });
  const plafond = Math.max(1, Math.min(MISE_COMBINE_MAX, Math.floor(pieces / 3)));
  return { type: "parier_avance", selections, mise: h.entier(1, plafond) };
}
