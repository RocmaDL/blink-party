// Règles d’affichage du téléphone au tour par tour : qui peut agir, quand vibrer, comment lire une route.
// Fonctions pures (testées avec `node --test`), sans React ni navigateur.

import type { ActionAttendue, ActionJoueur, CoteTournesol, EtatPrive, EtatPublic, IdCase, IdObjet, JoueurPublic, LieuHalte, Plateau, PoussePublique, TypeCase } from "@blink/shared";
import { de, pluriel, signe } from "../lib/format.ts";
import { aRebours, distance, estOuvert, navettesAPortee } from "./carte.ts";

/** Actions que seul le joueur actif peut avoir pendant un tour. */
const ACTIONS_DE_TOUR: ReadonlySet<ActionAttendue["type"]> = new Set(["mon_tour", "route", "blink", "halte", "station", "cible", "attraction"]);

/** Vrai quand c’est à ce téléphone de jouer son tour. */
export function estMonTour(etat: EtatPublic, prive: EtatPrive): boolean {
  return etat.phase === "tour_joueur" && etat.joueurActifId !== null && etat.joueurActifId === prive.joueurId;
}

/**
 * Action à afficher. Une action de tour n’est montrée qu’au joueur actif : un téléphone qui n’est pas
 * le joueur actif (message tardif, état en retard) retombe sur « attente », donc sans aucun bouton de tour.
 * Le dé d’ordre n’existe que pendant l’ordre de passage. Le duel, lui, attend deux joueurs, dont un qui n’est pas actif.
 */
export function actionAffichable(etat: EtatPublic, prive: EtatPrive): ActionAttendue | null {
  const a = prive.actionAttendue;
  if (!a) return null;
  if (a.type === "de_ordre") return etat.phase === "ordre_passage" ? a : { type: "attente" };
  if (a.type === "duel") return etat.phase === "tour_joueur" && etat.etape === "duel" ? a : { type: "attente" };
  if (ACTIONS_DE_TOUR.has(a.type) && !estMonTour(etat, prive)) return { type: "attente" };
  return a;
}

/**
 * Faut-il regarder ce téléphone maintenant ? Vrai à l’annonce de son tour, puis à chaque fois que la main y revient : route,
 * Blink, halte, Station, attraction, objet à choisir… Faux pendant que la télé joue. Le mini-jeu a son propre décompte.
 */
export function mainAuTelephone(etat: EtatPublic, prive: EtatPrive, action: ActionAttendue | null): boolean {
  if (etat.pause) return false;
  if (estMonTour(etat, prive) && etat.etape === "annonce") return true;
  switch (action?.type) {
    case "mon_tour":
    case "duel":
      return !action.deJaLance;
    case "route":
    case "blink":
    case "halte":
    case "station":
    case "cible":
    case "attraction":
    case "objet_gratuit":
    case "evenement":
      return true;
    default:
      return false;
  }
}

export interface Vibreur {
  /** À appeler à chaque rendu avec « la main est-elle à ce téléphone ? » : vibre au passage de faux à vrai. */
  maj(monTour: boolean): boolean;
}

/** Vibre une fois quand la main arrive (jamais à la première observation, ni deux fois de suite). */
export function creerVibreur(vibrer: (ms: number) => void, dureeMs = 200): Vibreur {
  let avant: boolean | null = null;
  return {
    maj(monTour) {
      const arrive = avant === false && monTour;
      avant = monTour;
      if (arrive) vibrer(dureeMs);
      return arrive;
    },
  };
}

export interface ChoixRoute {
  /** Prochaine case choisie à l’embranchement (c’est ce que le serveur attend). */
  prochaineCase: IdCase;
  /** « Route principale », « Vers la Serre », « Tourner le Tournesol » : le mot de la flèche, sur la télé. */
  nom: string;
  /** « vers le Potager », ou null. */
  vers: string | null;
  /** La route passe par le Blink. */
  blink: boolean;
  /** Le libellé complet du serveur, pour les lecteurs d’écran. */
  libelle: string;
  parDefaut: boolean;
  /** Suite probable annoncée par le serveur, prochaine case comprise. */
  chemin: IdCase[];
  /** Pièces à payer pour prendre cette route, ou null. */
  prix: number | null;
}

/** Le serveur écrit « Vers la Serre · vers le Port · 4 cases · passe par le Blink » (route-moteur.ts, `libelleChemin`). */
export function choixDeRoute(action: Extract<ActionAttendue, { type: "route" }>): ChoixRoute[] {
  return action.choix.map((c) => {
    const [nom, ...suite] = c.libelle.split(" · ");
    return {
      prochaineCase: c.direction,
      nom: nom || c.libelle,
      vers: suite.find((p) => p.startsWith("vers ")) ?? null,
      blink: suite.some((p) => /par le Blink/.test(p)),
      libelle: c.libelle,
      parDefaut: c.direction === action.parDefaut,
      chemin: c.chemin?.length ? c.chemin : [c.direction],
      prix: c.prix ?? null,
    };
  });
}

/** Le choix envoie la prochaine case, jamais la case d’arrivée du déplacement. */
export function actionChoisirRoute(choix: Pick<ChoixRoute, "prochaineCase">): ActionJoueur {
  return { type: "choisir_route", direction: choix.prochaineCase };
}

/** Ce que le serveur dit d’une route, quand on n’a pas son plateau pour en lire les cases : « 5 cases », « Passe par la boutique ». */
export function notesDuServeur({ libelle }: Pick<ChoixRoute, "libelle">): string[] {
  return libelle.split(" · ").slice(1).filter((p) => !p.startsWith("vers ")).map((p) => p.charAt(0).toUpperCase() + p.slice(1));
}

export interface EtapeRoute {
  id: IdCase;
  type: TypeCase | null;
  blink: boolean;
}

export interface TraceRoute {
  etapes: EtapeRoute[];
  /** Combien de cases, en partant de la première, sont certaines : ensuite un autre choix attend, et la suite n’est que probable. */
  certaines: number;
}

/** Les liens dans le sens de la marche. Avec un Demi-tour, on les prend à l’envers, sauf ceux à sens unique (navettes, départ). */
function liensDuSens(plateau: Plateau | null, de: IdCase | null, vers: IdCase | undefined): Plateau["liens"] {
  if (!plateau) return [];
  if (de === null || plateau.liens.some((l) => l.de === de && l.vers === vers)) return plateau.liens;
  return aRebours(plateau).liens;
}

/**
 * Les cases d’une route, pour la dessiner. `plateau` null (plateau inconnu) : des cases sans type, dont seule la
 * première est sûre. `cote` : côté du Tournesol si le joueur ne peut pas le tourner, donc sans choix à la Clairière.
 */
export function tracerRoute(plateau: Plateau | null, chemin: IdCase[], caseBlink: IdCase, navettes: readonly number[], de: IdCase | null = null, cote: CoteTournesol | null = null): TraceRoute {
  const type = (id: IdCase): TypeCase | null => plateau?.cases.find((c) => c.id === id)?.type ?? null;
  const etapes = chemin.map((id) => ({ id, type: type(id), blink: id === caseBlink }));
  const liens = liensDuSens(plateau, de, chemin[0]);
  const bifurque = chemin.slice(0, -1).findIndex((id, i) => {
    const suites = liens.filter((l) => l.de === id && estOuvert(l, navettes, cote));
    return suites.length !== 1 || suites[0]!.vers !== chemin[i + 1];
  });
  return { etapes, certaines: bifurque < 0 ? chemin.length : bifurque + 1 };
}

/** Les lieux du plateau, tels qu’on les nomme dans une phrase. */
export const NOM_LIEU = { boutique: "la boutique", serre: "la Serre", lunette: "la Lunette", vol_blink: "la Pie", cueillette: "la Cueillette", citerne: "la Citerne" } as const satisfies Partial<Record<TypeCase, string>>;

export interface ContexteRoute {
  /** Pièces qui manquent pour le Blink (0 ou moins : assez), null si le prix est inconnu. */
  manque: number | null;
  /** Nom déjà écrit sur le bouton : on ne répète pas « la Serre » sous « Vers la Serre ». */
  nom?: string;
  moi?: Pick<JoueurPublic, "id" | "pieces">;
  joueurs?: readonly (Pick<JoueurPublic, "id" | "pseudo" | "position" | "pieces"> & { effets?: readonly string[] })[];
  pousses?: readonly PoussePublique[];
  citerne?: number;
  /** Cases jusqu’au Blink en prenant cette route ; null si on l’ignore. */
  blinkA?: number | null;
  /** Aucune autre route proposée n’y mène en si peu de cases. */
  plusCourt?: boolean;
  /** Finir sur une case occupée lance un duel. Faux tant que les attractions ne sont pas arrivées. */
  duels?: boolean;
}

/** Ni en veille, ni retiré, ni pas encore entré en jeu : on peut le défier (la règle de `adversaireDuel`, au serveur). */
const defiable = (j: { effets?: readonly string[] }): boolean => !["veille", "retire", "arrive_au_prochain_tour"].some((e) => j.effets?.includes(e));

/**
 * Pour chaque route proposée, combien de cases jusqu’au Blink, et laquelle est la plus courte. À reculons (Demi-tour), null :
 * au tour suivant, le pion repart dans l’autre sens. `pas` : cases qui restent à ce dé, la première comprise ; une navette plus
 * loin que ça ne compte pas, elle aura changé de quai.
 */
export function blinkParRoute(plateau: Pick<Plateau, "liens"> | null, de: IdCase | null, directions: readonly IdCase[], caseBlink: IdCase, navettes: readonly number[], cote: CoteTournesol | null, pas: number): { blinkA: number | null; plusCourt: boolean }[] {
  const loin = directions.map((d) => {
    if (!plateau || !plateau.liens.some((l) => l.de === de && l.vers === d)) return null;
    const n = distance(plateau, d, caseBlink, navettesAPortee(plateau, d, navettes, cote, pas - 1), cote);
    return n === null ? null : n + 1;
  });
  const connus = loin.filter((n): n is number => n !== null);
  const mieux = Math.min(...connus);
  return loin.map((n) => ({ blinkA: n, plusCourt: n === mieux && connus.length > 1 && connus.filter((x) => x === mieux).length === 1 }));
}

/** Ce qu’une route apporte ou coûte, en trois phrases très courtes au plus, la plus importante d’abord. */
export function notesDeRoute({ etapes, certaines }: TraceRoute, { manque, nom = "", moi, joueurs = [], pousses = [], citerne = 0, blinkA = null, plusCourt = false, duels = true }: ContexteRoute): string[] {
  const notes: string[] = [];
  const sures = etapes.slice(0, certaines);
  const arrivee = certaines === etapes.length ? etapes.at(-1) : undefined;
  const blink = etapes.findIndex((e) => e.blink);
  if (blink >= 0 && manque !== null) {
    if (manque > 0) notes.push(`Blink\u00A0: il manque ${pluriel(manque, "pièce", "pièces")}`);
    else notes.push(blink < certaines ? "Tu peux y acheter le Blink" : "Peut mener au Blink");
  } else if (blinkA !== null) notes.push(`Blink à ${pluriel(blinkA, "case", "cases")}${plusCourt ? ", le plus court" : ""}`);
  if (arrivee?.type === "citerne" && citerne > 0) notes.push(`Tu vides la Citerne\u00A0: ${signe(citerne)}\u00A0pièces`);
  const dues = pousses.filter((p) => p.joueurId !== moi?.id && sures.some((e) => e.id === p.caseId));
  if (dues.length > 0) {
    const chez = dues.length === 1 ? joueurs.find((j) => j.id === dues[0]!.joueurId)?.pseudo : undefined;
    notes.push(`${dues.length > 1 ? `${dues.length}\u00A0Pousses` : chez ? `Pousse ${de(chez)}${chez}` : "Une Pousse"}\u00A0: ${signe(-dues.reduce((n, p) => n + p.peage, 0))}\u00A0pièces`);
  }
  if (duels && arrivee && moi && arrivee.type !== "depart") {
    const rival = joueurs.filter((j) => j.id !== moi.id && j.position === arrivee.id && defiable(j)).sort((a, b) => b.pieces - a.pieces)[0];
    if (rival && rival.pieces + moi.pieces > 0) notes.push(`Duel contre ${rival.pseudo}`);
  }
  // S’arrêter pile sur la Citerne se dit plus haut ; passer dessus ne donne rien.
  const lieux = sures.slice(0, etapes.length - 1).flatMap((e) => (e.type && e.type in NOM_LIEU && e.type !== "citerne" ? [NOM_LIEU[e.type as keyof typeof NOM_LIEU]] : []));
  const croises = [...new Set(lieux)].filter((l) => !nom.endsWith(l));
  if (croises.length > 0) notes.push(`Passe par ${croises.join(", ").replace(/, ([^,]+)$/, " et $1")}`);
  if (certaines < etapes.length && notes.length < (blinkA === null ? 2 : 1)) notes.push("Autre choix en route");
  return notes.slice(0, 3);
}

// ---------- La Graine ----------

/** Pourquoi la Graine ne se plante pas ici, ou null si elle peut l’être, ou si on ne connaît pas la case. */
export function raisonGraine(plateau: Pick<Plateau, "cases"> | null, position: IdCase | null, pousses: readonly PoussePublique[]): string | null {
  const type = plateau?.cases.find((c) => c.id === position)?.type;
  if (pousses.some((p) => p.caseId === position)) return "Il y a déjà une Pousse sur ta case.";
  return !type || type === "bleue" || type === "rouge" ? null : "Ta case n’est ni bleue ni rouge.";
}

/** Objets à montrer avant le dé : ceux que le serveur accepte, et la Graine, grisée avec sa raison quand elle attend mieux. */
export function objetsDuTour(action: Extract<ActionAttendue, { type: "mon_tour" }>, inventaire: readonly IdObjet[], raison: string | null): { id: IdObjet; raison: string | null }[] {
  if (action.deJaLance) return [];
  return inventaire.flatMap((id): { id: IdObjet; raison: string | null }[] => {
    if (action.objetsUtilisables.includes(id)) return [{ id, raison: null }];
    return id === "graine" ? [{ id, raison: raison ?? "Pas possible sur ta case." }] : [];
  });
}

/** Rang de passage (1 = premier) d’un joueur, ou null tant que l’ordre n’est pas fixé. */
export function rangDePassage(etat: EtatPublic, joueurId: string): number | null {
  const i = etat.ordre.indexOf(joueurId);
  return i >= 0 ? i + 1 : null;
}

/** Dans combien de tours c’est à lui : « Tu joues juste après », « Encore 2 joueurs avant toi », et au-delà du mini-jeu. Null si l’ordre est inconnu. */
export function phrasePassage(etat: EtatPublic, joueurId: string): string | null {
  const moi = etat.ordre.indexOf(joueurId);
  const actif = etat.joueurActifId === null ? -1 : etat.ordre.indexOf(etat.joueurActifId);
  if (moi < 0 || actif < 0 || moi === actif) return null;
  if (moi > actif) return moi - actif === 1 ? "Tu joues juste après" : `Encore ${moi - actif}\u00A0joueurs avant toi`;
  if (etat.tour >= etat.reglages.toursTotal) return "Tu as joué ton dernier tour";
  return moi === 0 ? "Après le mini-jeu, tu commences" : `Après le mini-jeu, ${pluriel(moi, "joueur", "joueurs")} avant toi`;
}

/** Ce que fait le joueur dont c’est le tour, en une phrase : « Léa choisit sa route ». */
export function phraseActivite(etat: EtatPublic, nom: string): string {
  switch (etat.etape) {
    case "choix":
      return `${nom} va lancer son dé`;
    case "de":
      return `${nom} lance son dé`;
    case "deplacement":
      return etat.pasRestants ? `${nom} avance, encore ${pluriel(etat.pasRestants, "case", "cases")}` : `${nom} avance`;
    case "route":
      return `${nom} choisit sa route`;
    case "blink":
      return etat.blinkPropose ? `${nom} hésite devant le Blink` : `${nom} est devant le Blink`;
    case "halte":
      return etat.halte ? `${nom} hésite devant ${NOM_LIEU[LIEU_DE_HALTE[etat.halte.lieu]]}` : `${nom} avance`;
    case "station":
      return `${nom} fait ses courses`;
    case "case":
      return `${nom} découvre sa case`;
    default:
      return `Au tour ${de(nom)}${nom}`;
  }
}

/** Qui le Capitaine peut passer : « Léa », « Léa et Tom ». Null si on l’attend aussi : le serveur répondrait à sa place. */
export function aPasser(etat: Pick<EtatPublic, "joueurs">, attendus: readonly string[], moiId: string): string | null {
  if (attendus.includes(moiId)) return null;
  const noms = attendus.flatMap((id) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? []);
  if (noms.length === 0) return null;
  return noms.length > 2 ? `${noms.length}\u00A0joueurs` : noms.join(" et ");
}

/** Le lieu d’une halte, tel qu’il est écrit sur le plateau. */
export const LIEU_DE_HALTE = { boutique: "boutique", serre: "serre", lunette: "lunette", pie: "vol_blink", cueillette: "cueillette" } as const satisfies Record<LieuHalte, keyof typeof NOM_LIEU>;

/** En passant devant un lieu : le pion repart ensuite. Null à l’arrêt, il n’y a rien à annoncer. */
export function phraseApresStation(pasRestants: number | null): string | null {
  if (!pasRestants || pasRestants < 1) return null;
  return `Il te reste ${pasRestants}\u00A0${pasRestants > 1 ? "cases" : "case"} après`;
}
