// Lire le parcours sur la carte du téléphone : ce que chaque case est en ce moment, ce qu’elle fait, à combien de pas elle est
// et quel dé y mène. Fonctions pures (testées avec `node --test`), sans React.
//
// Une case pas encore ouverte n’existe pas pour le joueur : elle se montre et se lit comme une petite case (+2 pièces).

import { LIBELLE_QUARTIER, navettesOuvertesAuTour, typeVisible, type EtatPublic, type IdCase, type IdNouveaute, type JoueurPublic, type Plateau, type TypeCase } from "@blink/shared";
import { nombre, pluriel, signe } from "../lib/format.ts";
import { MONTANTS } from "../lib/libelles.ts";
import { distance, estOuvert, type Cliche } from "./carte.ts";
import { LIEU_DE_HALTE, NOM_LIEU } from "./tour.ts";

// ---------- Le plateau tel qu’il est aujourd’hui ----------

/** Le plateau avec ses cases fermées remplacées par des petites cases. Sans liste (serveur plus ancien), tout est ouvert. */
export function plateauVisible(plateau: Plateau, ouvertes: readonly IdNouveaute[] | undefined): Plateau {
  if (ouvertes === undefined) return plateau;
  return { ...plateau, cases: plateau.cases.map((c) => ({ ...c, type: typeVisible(c.type, ouvertes) })) };
}

/** Cette nouveauté est-elle arrivée ? Un serveur plus ancien n’en dit rien : tout est là. */
export const estArrivee = (etat: Pick<EtatPublic, "plateau">, id: IdNouveaute): boolean => etat.plateau.nouveautes === undefined || etat.plateau.nouveautes.includes(id);

/** Vaisseaux à quai ce tour-ci : aucun avant que les navettes n’arrivent. */
export function navettesAQuai(etat: Pick<EtatPublic, "plateau">): number[] {
  if (!estArrivee(etat, "navettes")) return [];
  return etat.plateau.navettesOuvertes ?? [etat.plateau.navetteOuverte];
}

// ---------- Où mène mon prochain dé ----------

/** Vrai si j’ai déjà joué pendant cette manche : mon prochain dé est à la suivante. */
export function dejaJoue(etat: Pick<EtatPublic, "phase" | "ordre" | "joueurActifId" | "etape">, moiId: string): boolean {
  if (etat.phase !== "tour_joueur") return etat.phase === "transition_mini_jeu" || etat.phase === "mini_jeu" || etat.phase === "recompenses";
  const moi = etat.ordre.indexOf(moiId);
  const actif = etat.joueurActifId === null ? -1 : etat.ordre.indexOf(etat.joueurActifId);
  return moi >= 0 && actif >= 0 && (moi < actif || (moi === actif && etat.etape !== "annonce" && etat.etape !== "choix"));
}

/** Les navettes qui seront à quai quand je lancerai mon dé : elles changent à chaque manche. */
export function navettesDeMonDe(etat: EtatPublic, moiId: string): number[] {
  const cette = navettesAQuai(etat);
  if (cette.length === 0 || etat.plateau.navettesOuvertes === undefined || !dejaJoue(etat, moiId)) return cette;
  return navettesOuvertesAuTour(etat.tour + 1, MONTANTS.navettesParTour);
}

const FACES = [1, 2, 3, 4, 5, 6] as const;

/**
 * Les cases où mon prochain dé peut m’arrêter, et les valeurs du dé qui y mènent. À une bifurcation, toutes les routes
 * comptent : c’est moi qui choisirai. Ancré, mon dé est divisé par deux, arrondi au supérieur.
 */
export function casesAtteignables(plateau: Pick<Plateau, "liens">, de: IdCase | null, navettes: readonly number[], cote: Cliche["decor"]["tournesol"] = null, ancre = false): Map<IdCase, number[]> {
  const cases = new Map<IdCase, number[]>();
  if (de === null) return cases;
  const bords: IdCase[][] = [[de]];
  for (let n = 1; n <= 6; n++) {
    const suite = new Set<IdCase>();
    for (const c of bords[n - 1]!) {
      const sorties = plateau.liens.filter((l) => l.de === c && estOuvert(l, navettes, cote));
      if (sorties.length === 0) suite.add(c); // cul-de-sac : le pion s’arrête là
      for (const l of sorties) suite.add(l.vers);
    }
    bords.push([...suite]);
  }
  for (const face of FACES) for (const c of bords[ancre ? Math.ceil(face / 2) : face]!) cases.set(c, [...(cases.get(c) ?? []), face]);
  return cases;
}

/** « un 3 », « un 3 ou un 5 », « un 1, un 2 ou un 3 ». */
export const phraseFaces = (faces: readonly number[]): string => faces.map((f) => `un\u00A0${f}`).join(", ").replace(/, ([^,]+)$/, " ou $1");

export interface Chemin {
  /** Nombre de cases au plus court ; 0 : j’y suis ; null : aucune route ouverte. */
  pas: number | null;
  /** Valeurs du prochain dé qui m’arrêtent là. */
  faces: number[];
  /** Pièces à payer au Tournesol, seulement si on ne peut pas y aller autrement. */
  peage: number | null;
}

/** De ma case à celle-ci. `peutTourner` : j’ai de quoi tourner le Tournesol, sa route fermée compte alors aussi. */
export function cheminVers(plateau: Pick<Plateau, "liens">, de: IdCase | null, vers: IdCase, navettes: readonly number[], cote: Cliche["decor"]["tournesol"], peutTourner: boolean, ancre = false): Chemin {
  const lire = (c: Cliche["decor"]["tournesol"]) => ({ pas: distance(plateau, de, vers, navettes, c), faces: casesAtteignables(plateau, de, navettes, c, ancre).get(vers) ?? [] });
  const gratuit = lire(cote);
  if (cote !== null && peutTourner && gratuit.faces.length === 0) {
    const payant = lire(null);
    if (payant.faces.length > 0 || (gratuit.pas === null && payant.pas !== null)) return { ...payant, peage: MONTANTS.tournesol };
  }
  return { ...gratuit, peage: null };
}

/** « À 3 cases de toi. Fais un 3 pour tomber dessus. » */
export function phraseChemin({ pas, faces, peage }: Chemin): string {
  if (pas === null) return "Aucune route ouverte n’y mène depuis ta case.";
  if (pas === 0) return faces.length > 0 ? `Tu es dessus. Tu y reviens avec ${phraseFaces(faces)}.` : "Tu es dessus.";
  const loin = `À ${pluriel(pas, "case", "cases")} de toi`;
  const payer = peage === null ? "" : `, en payant ${pluriel(peage, "pièce", "pièces")} au Tournesol`;
  return faces.length > 0 ? `${loin}${payer}. Fais ${phraseFaces(faces)} pour tomber dessus.` : `${loin}${payer}.`;
}

// ---------- Ce que fait une case ----------

const TITRES: Partial<Record<TypeCase, string>> = { bleue: "Case bleue", rouge: "Case rouge", petite: "Petite case", chaos: "Case Chaos", cadeau: "Case Cadeau", depart: "Le départ" };

/** « La Pie », « Case bleue » : le nom d’une case en titre. */
export function titreCase(type: TypeCase): string {
  const nom = TITRES[type] ?? (NOM_LIEU as Partial<Record<TypeCase, string>>)[type] ?? "Case";
  return nom.charAt(0).toUpperCase() + nom.slice(1);
}

export interface ContexteCase {
  citerne: number;
  crepuscule: boolean;
  prixBlink: number;
}

/** Ce que fait une case, en une phrase, avec le vrai montant (`MONTANTS`, le même que le serveur). */
export function effetCase(type: TypeCase, { citerne, crepuscule, prixBlink }: ContexteCase): string {
  const M = MONTANTS;
  const soir = crepuscule ? M.soir : 1;
  const p = (n: number) => `${signe(n)}\u00A0pièces`;
  switch (type) {
    case "bleue":
      return `${p(M.bleue * soir)} si tu t’arrêtes ici.`;
    case "petite":
      return `${p(M.petite)} si tu t’arrêtes ici.`;
    case "rouge":
      return `${p(-M.rouge * soir)} si tu t’arrêtes ici.`;
    case "boutique":
      return "On y achète des objets, 3 au plus par passage.";
    case "chaos":
      return "Arrête-toi ici et le sort décide. Souvent, ça fait mal.";
    case "cadeau":
      return `Un objet gratuit si tu t’arrêtes ici. Sac plein\u00A0: ${p(M.cadeauSiPlein)}.`;
    case "serre":
      return `On y achète une Graine pour ${M.graine}\u00A0pièces\u00A0: tes rivaux paieront en passant dessus.`;
    case "lunette":
      return `Pour ${M.lunette}\u00A0pièces, tu envoies le Blink dans un autre quartier.`;
    case "vol_blink":
      return `Chipe ${M.pieVol}\u00A0pièces à un joueur, ou un Blink pour ${nombre(prixBlink + M.pieBlinkEnPlus)}\u00A0pièces.`;
    case "cueillette":
      return `${M.pommes}\u00A0pommes à ${M.parPomme}\u00A0pièces, dont une véreuse qui vide ton panier.`;
    case "citerne":
      return citerne > 0 ? `Arrête-toi pile ici\u00A0: les ${pluriel(citerne, "pièce est", "pièces sont")} à toi.` : "Arrête-toi pile ici pour la vider. Elle est vide en ce moment.";
    case "depart":
      return "Tout le monde est parti d’ici. Rien à gagner, rien à perdre.";
    case "blink":
      return "Le Blink s’est posé ici.";
  }
}

/** Les lieux où le pion peut s’arrêter en route : le jeu demande « Entrer » ou « Passer ». */
const HALTES: ReadonlySet<TypeCase> = new Set(Object.values(LIEU_DE_HALTE));

export interface NoteCase {
  genre: "blink" | "piege" | "pousse" | "navette";
  texte: string;
}

export interface FicheDeCase {
  id: IdCase;
  type: TypeCase;
  titre: string;
  effet: string;
  /** Ce qui s’y ajoute en ce moment : le Blink, un piège, une Pousse, une navette à quai. */
  notes: NoteCase[];
  /** Les joueurs posés dessus. */
  occupants: JoueurPublic[];
  chemin: string;
}

/** Tout ce qu’on peut dire d’une case touchée. `montre` : ce que la télé a déjà montré, jamais plus. */
export function ficheDeCase(etat: EtatPublic, plateau: Plateau, montre: Cliche, moi: JoueurPublic, id: IdCase): FicheDeCase | null {
  const c = plateau.cases.find((x) => x.id === id);
  if (!c) return null;
  const pseudo = (j: string) => etat.joueurs.find((x) => x.id === j)?.pseudo ?? "un joueur";
  const { tournesol, citerne, pousses } = montre.decor;
  const prix = moi.prixBlink ?? etat.plateau.prixBlink;
  const notes: NoteCase[] = [];
  if (montre.caseBlink === id) {
    const manque = prix - moi.pieces;
    notes.push({ genre: "blink", texte: `Le Blink est ici\u00A0: ${pluriel(prix, "pièce", "pièces")}. ${manque > 0 ? `Il t’en manque ${manque}.` : "Passer dessus suffit pour l’acheter."}` });
  }
  for (const piege of (etat.pieges ?? []).filter((x) => x.caseId === id)) {
    notes.push({ genre: "piege", texte: `Peau de banane de ${piege.poseurId === moi.id ? "toi" : pseudo(piege.poseurId)}\u00A0: ${signe(-MONTANTS.banane)}\u00A0pièces pour qui s’y arrête.` });
  }
  const pousse = pousses.find((x) => x.caseId === id);
  if (pousse) {
    const peage = etat.plateau.peage ?? MONTANTS.peage;
    notes.push({ genre: "pousse", texte: pousse.joueurId === moi.id ? `Ta Pousse\u00A0: les autres te versent ${peage}\u00A0pièces en passant.` : `Pousse de ${pseudo(pousse.joueurId)}\u00A0: passer dessus coûte ${peage}\u00A0pièces.` });
  }
  const navettes = navettesAQuai(etat);
  for (const l of plateau.liens.filter((x) => x.de === id && x.navette !== undefined && navettes.includes(x.navette))) {
    const quartier = plateau.cases.find((x) => x.id === l.vers)?.quartier;
    notes.push({ genre: "navette", texte: `Une navette en part${quartier ? ` vers ${LIBELLE_QUARTIER[quartier]}` : ""}, pour une seule case de ton dé.` });
  }
  const ancre = moi.effets.includes("ancre");
  const peutTourner = estArrivee(etat, "attractions") && moi.pieces >= (etat.plateau.tournesol?.prix ?? MONTANTS.tournesol);
  return {
    id,
    type: c.type,
    titre: titreCase(c.type),
    effet: effetCase(c.type, { citerne, crepuscule: !!etat.plateau.crepuscule, prixBlink: prix }) + (HALTES.has(c.type) ? " Tu peux y entrer même en passant." : ""),
    notes,
    occupants: etat.joueurs.filter((j) => montre.positions[j.id] === id),
    chemin: phraseChemin(cheminVers(plateau, montre.positions[moi.id] ?? null, id, navettesDeMonDe(etat, moi.id), tournesol, peutTourner, ancre)),
  };
}
