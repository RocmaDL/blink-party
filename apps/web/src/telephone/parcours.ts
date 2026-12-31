// Lire le parcours sur la carte du téléphone : ce que chaque case est en ce moment, ce qu’elle fait, à combien de pas elle est
// et quel dé y mène. Fonctions pures (testées avec `node --test`), sans React.
//
// Une case pas encore ouverte n’existe pas pour le joueur : elle se montre et se lit comme une petite case (+2 pièces).

import { aMecanique, LIBELLE_QUARTIER, navettesOuvertesAuTour, nouveauteActive, palierTournesol, plateauParId, poussesGrandissent, tournesolAuTour, typeVisible, type CoteTournesol, type EtatPublic, type IdCase, type IdNouveaute, type JoueurPublic, type Plateau, type TypeCase } from "@blink/shared";
import { de as elision, nombre, pluriel, sansArticle, signe } from "../lib/format.ts";
import { MONTANTS } from "../lib/libelles.ts";
import { aRebours, cheminCourt, distance, estOuvert, navettesAPortee, type Cliche } from "./carte.ts";
import { LIEU_DE_HALTE, NOM_LIEU } from "./tour.ts";

// ---------- Le plateau tel qu’il est aujourd’hui ----------

/** Le plateau avec ses cases fermées remplacées par des petites cases. Sans liste (serveur plus ancien), tout est ouvert. */
export function plateauVisible(plateau: Plateau, ouvertes: readonly IdNouveaute[] | undefined): Plateau {
  if (ouvertes === undefined) return plateau;
  return { ...plateau, cases: plateau.cases.map((c) => ({ ...c, type: typeVisible(c.type, ouvertes, plateau) })) };
}

/** Cette nouveauté est-elle arrivée ? Un serveur plus ancien n’en dit rien : tout est là. Plateau inconnu : seule la liste compte. */
export function estArrivee(etat: Pick<EtatPublic, "plateau">, id: IdNouveaute): boolean {
  const { id: idPlateau, nouveautes } = etat.plateau;
  const plateau = plateauParId(idPlateau);
  return plateau ? nouveauteActive(id, nouveautes, plateau) : nouveautes === undefined || nouveautes.includes(id);
}

/** Vaisseaux à quai ce tour-ci : aucun avant que les navettes n’arrivent, jamais sur un plateau qui n’en a pas. */
export function navettesAQuai(etat: Pick<EtatPublic, "plateau">): number[] {
  const plateau = plateauParId(etat.plateau.id);
  if ((plateau && !aMecanique(plateau, "navettes")) || !estArrivee(etat, "navettes")) return [];
  return etat.plateau.navettesOuvertes ?? [etat.plateau.navetteOuverte];
}

/**
 * Où mène la sortie que le Tournesol ouvre de ce côté : « vers la Serre », comme la flèche de la télé. Null sans Tournesol, ou
 * si elle mène à un lieu encore fermé : on n’annonce pas ce qui viendra. `plateau` : celui du jour (`plateauVisible`).
 */
export function sortieDuTournesol(plateau: Plateau, cote: CoteTournesol): string | null {
  const lien = plateau.liens.find((l) => l.aiguillage === cote);
  const nom = lien && plateau.nomsRoutes?.[`${lien.de}>${lien.vers}`];
  if (!nom) return null;
  const lieu = (Object.keys(NOM_LIEU) as (keyof typeof NOM_LIEU)[]).find((t) => nom.endsWith(NOM_LIEU[t]));
  if (lieu && !plateau.cases.some((c) => c.type === lieu)) return null;
  return nom.charAt(0).toLowerCase() + nom.slice(1);
}

// ---------- Où mène mon prochain dé ----------

/** Étapes où mon déplacement est terminé, et celles où le pion s’arrête en chemin : là, tout dépend des cases qui restent. */
const FINIES: ReadonlySet<EtatPublic["etape"]> = new Set(["case", "duel", "fin"]);
const EN_CHEMIN: ReadonlySet<EtatPublic["etape"]> = new Set(["route", "blink", "halte", "station", "attraction"]);

/** Vrai si j’ai déjà joué pendant cette manche : mon prochain dé est à la suivante. Pion en chemin : pas encore, il lui reste des cases. */
export function dejaJoue(etat: Pick<EtatPublic, "phase" | "ordre" | "joueurActifId" | "etape"> & { pasRestants?: number | null }, moiId: string): boolean {
  if (etat.phase !== "tour_joueur") return etat.phase === "transition_mini_jeu" || etat.phase === "mini_jeu" || etat.phase === "recompenses";
  const moi = etat.ordre.indexOf(moiId);
  const actif = etat.joueurActifId === null ? -1 : etat.ordre.indexOf(etat.joueurActifId);
  if (moi < 0 || actif < 0 || moi !== actif) return moi >= 0 && moi < actif;
  return FINIES.has(etat.etape) || (EN_CHEMIN.has(etat.etape) && !etat.pasRestants);
}

/** Les navettes qui seront à quai quand je lancerai mon dé : elles changent à chaque manche. La Clé d’un autre ne sert qu’à lui. */
export function navettesDeMonDe(etat: EtatPublic, moiId: string): number[] {
  const cette = navettesAQuai(etat);
  if (cette.length === 0 || etat.plateau.navettesOuvertes === undefined) return cette;
  if (dejaJoue(etat, moiId)) return navettesOuvertesAuTour(etat.tour + 1, MONTANTS.navettesParTour);
  const pourTous = etat.evenement?.id === "grand_depart" && etat.evenement.etape === "actif";
  const auTourDUnAutre = etat.phase === "tour_joueur" && etat.joueurActifId !== null && etat.joueurActifId !== moiId;
  return auTourDUnAutre && !pourTous ? navettesOuvertesAuTour(etat.tour, MONTANTS.navettesParTour) : cette;
}

/** Le côté que le Tournesol ouvrira quand je lancerai mon dé : il tourne à chaque manche, même si quelqu’un l’a payé. */
export function tournesolDeMonDe(etat: EtatPublic, moiId: string, montre: Cliche["decor"]["tournesol"]): Cliche["decor"]["tournesol"] {
  return montre !== null && dejaJoue(etat, moiId) ? tournesolAuTour(etat.tour + 1) : montre;
}

/** Ce que mon prochain dé peut faire. */
export interface MonDe {
  /** Résultat du dé → cases parcourues. Un seul : le compte est déjà connu. Vide : le dé roule, ou le pion saute. */
  pas: ReadonlyMap<number, number>;
  /** Demi-tour : ce déplacement se fait à reculons. */
  arriere: boolean;
}

/** Un même dé est toujours le même objet : la carte ne se recalcule pas à chaque message. */
const DES = new Map<string, MonDe>();

/** `des` dés à tirer, plus `connu`. Ancré, le total est divisé par deux, arrondi au supérieur. */
export function lancer({ des = 1, connu = 0, ancre = false, arriere = false }: { des?: number; connu?: number; ancre?: boolean; arriere?: boolean } = {}): MonDe {
  const cle = [des, connu, ancre, arriere].join();
  let de = DES.get(cle);
  if (!de) {
    const totaux = Array.from({ length: 5 * des + 1 }, (_, i) => connu + des + i).filter((t) => t > 0);
    de = { pas: new Map(totaux.map((t) => [t, ancre ? Math.ceil(t / 2) : t])), arriere };
    DES.set(cle, de);
  }
  return de;
}

const DE_ORDINAIRE = lancer();
const pasMax = (de: MonDe): number => Math.max(0, ...de.pas.values());
/** Le compte est déjà connu : on ne dit plus quel nombre faire. */
export const compteConnu = (de: MonDe): boolean => de.pas.size === 1;

/** Mon prochain dé, avec ce qui le change : mes objets, l’Ancre, l’événement du plateau, ou les cases qui me restent si je suis en chemin. */
export function monDe(etat: EtatPublic, moi: Pick<JoueurPublic, "id" | "effets" | "prochainDe">): MonDe {
  const ancre = moi.effets.includes("ancre");
  if (dejaJoue(etat, moi.id)) return lancer({ ancre });
  const { des = 1, connu = 0, arriere = false } = moi.prochainDe ?? {};
  const lance = etat.phase === "tour_joueur" && etat.joueurActifId === moi.id && etat.etape !== "annonce" && etat.etape !== "choix";
  if (lance) return lancer({ des: 0, connu: EN_CHEMIN.has(etat.etape) ? (etat.pasRestants ?? 0) : 0, arriere });
  return lancer({ des, connu, ancre, arriere });
}

/** Le plateau dans le sens où je vais. */
const dansMonSens = (plateau: Plateau, de: MonDe): Plateau => (de.arriere ? aRebours(plateau) : plateau);

/**
 * Ce qui compte pour aller au Blink : les navettes que mon prochain dé atteint. Plus loin, le quai aura changé avant que
 * j’arrive. À reculons, seulement si ce dé peut y mener : ensuite, je repars vers l’avant. `payer` : je tourne le Tournesol.
 */
export function routeDuBlink(etat: EtatPublic, plateau: Plateau, montre: Cliche, moi: Pick<JoueurPublic, "id" | "effets" | "prochainDe">, payer = false): IdCase[] | null {
  const de = monDe(etat, moi);
  const sol = dansMonSens(plateau, de);
  const ici = montre.positions[moi.id] ?? null;
  const cote = tournesolDeMonDe(etat, moi.id, montre.decor.tournesol);
  const route = cheminCourt(sol, ici, montre.caseBlink, navettesAPortee(sol, ici, navettesDeMonDe(etat, moi.id), cote, pasMax(de)), payer ? null : cote);
  return de.arriere && route && route.length - 1 > pasMax(de) ? null : route;
}

/** Les cases où mon prochain dé peut m’arrêter, et les valeurs du dé qui y mènent. */
export function casesDeMonDe(plateau: Plateau, ici: IdCase | null, navettes: readonly number[], cote: Cliche["decor"]["tournesol"], de: MonDe): Map<IdCase, number[]> {
  return casesAtteignables(dansMonSens(plateau, de), ici, navettes, cote, de);
}

/**
 * Les cases où un dé peut m’arrêter, dans le sens des liens donnés. À une bifurcation, toutes les routes comptent : c’est
 * moi qui choisirai.
 */
export function casesAtteignables(plateau: Pick<Plateau, "liens">, ici: IdCase | null, navettes: readonly number[], cote: Cliche["decor"]["tournesol"] = null, de: MonDe = DE_ORDINAIRE): Map<IdCase, number[]> {
  const cases = new Map<IdCase, number[]>();
  if (ici === null) return cases;
  const bords: IdCase[][] = [[ici]];
  for (let n = 1; n <= pasMax(de); n++) {
    const suite = new Set<IdCase>();
    for (const c of bords[n - 1]!) {
      const sorties = plateau.liens.filter((l) => l.de === c && estOuvert(l, navettes, cote));
      if (sorties.length === 0) suite.add(c); // cul-de-sac : le pion s’arrête là
      for (const l of sorties) suite.add(l.vers);
    }
    bords.push([...suite]);
  }
  for (const [face, pas] of de.pas) for (const c of bords[pas]!) cases.set(c, [...(cases.get(c) ?? []), face]);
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

// ---------- Les raccourcis ----------

export interface Raccourci {
  /** `navette-2`, `tournesol`. */
  id: string;
  /** Numéro de la navette, null pour la route du Tournesol. */
  navette: number | null;
  de: IdCase;
  vers: IdCase;
  /** « Navette vers le quai des Lanternes ». */
  nom: string;
  /** Le même en un mot, pour un petit bouton : « Lanternes », « Tournesol ». */
  court: string;
  /** Mon prochain dé peut-il m’y faire passer ? */
  aPortee: boolean;
  /** Cases gagnées de ma case au Blink. 0 : hors de portée, ou la route ordinaire est aussi courte. */
  gain: number;
  /** Cases de moi au départ ; null : aucune route ouverte n’y mène. */
  loin: number | null;
  /** « À portée avec un 4 ou plus. » */
  acces: string;
}

const gagne = (sans: number | null, avec: number | null): number => (sans === null || avec === null ? 0 : Math.max(0, sans - avec));

/** Quand je peux prendre une sortie qui part à `pas` cases de moi : il faut un dé plus grand, car la prendre coûte une case. */
export function phraseAcces(pas: number | null, de: MonDe = DE_ORDINAIRE): string {
  if (pas === null) return "Aucune route ouverte n’y mène depuis ta case.";
  if (pas === 0) return "Départ de ta case.";
  const faces = [...de.pas].filter(([, n]) => n > pas).map(([face]) => face);
  if (faces.length > 0 && faces.length === de.pas.size) return "À portée de ton dé.";
  if (faces.length > 1) return `À portée avec un\u00A0${faces[0]} ou plus.`;
  if (faces.length === 1) return `À portée avec un\u00A0${faces[0]}.`;
  return `Départ à ${pluriel(pas, "case", "cases")} de toi.`;
}

/**
 * Ce qui coupe à travers le plateau pour mon prochain dé : les navettes à quai, et la sortie fermée de la Clairière quand la
 * payer me rapproche du Blink. Le meilleur d’abord. `montre` : ce que la télé a déjà montré, jamais plus.
 */
export function raccourcis(etat: EtatPublic, plateau: Plateau, montre: Cliche, moi: JoueurPublic): Raccourci[] {
  const ici = montre.positions[moi.id] ?? null;
  const de = monDe(etat, moi);
  // À reculons, ni navette ni Tournesol.
  if (ici === null || de.arriere) return [];
  const tournesol = tournesolDeMonDe(etat, moi.id, montre.decor.tournesol);
  const navettes = navettesDeMonDe(etat, moi.id);
  const proches = navettesAPortee(plateau, ici, navettes, tournesol, pasMax(de));
  const jusquAuBlink = (n: readonly number[], cote: Cliche["decor"]["tournesol"]) => distance(plateau, ici, montre.caseBlink, n, cote);
  const res: Raccourci[] = plateau.liens.filter((l) => l.navette !== undefined && navettes.includes(l.navette)).map((l) => {
    const quartier = plateau.cases.find((c) => c.id === l.vers)?.quartier;
    const loin = distance(plateau, ici, l.de, navettes, tournesol);
    const aPortee = proches.includes(l.navette!);
    return {
      id: `navette-${l.navette}`,
      navette: l.navette!,
      de: l.de,
      vers: l.vers,
      nom: `Navette${quartier ? ` vers ${LIBELLE_QUARTIER[quartier]}` : ""}`,
      court: quartier ? sansArticle(LIBELLE_QUARTIER[quartier]).replace(/^quai (de la |des |aux )/, "") : "Navette",
      // Chacune se compare à la route sans navette : deux navettes aussi bonnes l’une que l’autre raccourcissent toutes les deux.
      aPortee,
      gain: aPortee ? gagne(jusquAuBlink([], tournesol), jusquAuBlink([l.navette!], tournesol)) : 0,
      loin,
      acces: phraseAcces(loin, de),
    };
  });
  const prix = etat.plateau.tournesol?.prix ?? MONTANTS.tournesol;
  const fermee = tournesol === null ? undefined : plateau.liens.find((l) => l.aiguillage !== undefined && l.aiguillage !== tournesol);
  if (fermee && estArrivee(etat, palierTournesol(plateau)) && moi.pieces >= prix) {
    const loin = distance(plateau, ici, fermee.de, navettes, tournesol);
    const gain = loin !== null && loin < pasMax(de) ? gagne(jusquAuBlink(proches, tournesol), jusquAuBlink(proches, null)) : 0;
    if (gain > 0) res.push({ id: "tournesol", navette: null, de: fermee.de, vers: fermee.vers, nom: `Tourner le Tournesol pour ${pluriel(prix, "pièce", "pièces")}`, court: "Tournesol", aPortee: true, gain, loin, acces: phraseAcces(loin, de) });
  }
  return res.sort((a, b) => b.gain - a.gain || (a.loin ?? 99) - (b.loin ?? 99));
}

/** Ce qu’un raccourci m’apporte, en deux ou trois mots, comme sur la carte. */
export function phraseGain({ gain, aPortee, loin }: Pick<Raccourci, "gain" | "aPortee" | "loin">): string {
  if (gain > 0) return `−${pluriel(gain, "case", "cases")}`;
  if (aPortee) return "Pas plus court";
  return loin === null ? "Pas de route" : `À\u00A0${pluriel(loin, "case", "cases")}`;
}

/** De ma case à celle-ci. `peutTourner` : j’ai de quoi tourner le Tournesol, sa route fermée compte alors aussi. */
export function cheminVers(plateau: Pick<Plateau, "liens">, de: IdCase | null, vers: IdCase, navettes: readonly number[], cote: Cliche["decor"]["tournesol"], peutTourner: boolean, lance: MonDe = DE_ORDINAIRE): Chemin {
  const lire = (c: Cliche["decor"]["tournesol"]) => ({ pas: distance(plateau, de, vers, navettes, c), faces: casesAtteignables(plateau, de, navettes, c, lance).get(vers) ?? [] });
  const gratuit = lire(cote);
  if (cote !== null && peutTourner && gratuit.faces.length === 0) {
    const payant = lire(null);
    if (payant.faces.length > 0 || (gratuit.pas === null && payant.pas !== null)) return { ...payant, peage: MONTANTS.tournesol };
  }
  return { ...gratuit, peage: null };
}

/** « À 3 cases de toi. Fais un 3 pour tomber dessus. » */
export function phraseChemin({ pas, faces, peage }: Chemin, de: MonDe = DE_ORDINAIRE): string {
  if (de.arriere && faces.length === 0 && pas !== 0) return "Hors de portée\u00A0: avec ton Demi-tour, tu recules.";
  if (pas === null) return "Aucune route ouverte n’y mène depuis ta case.";
  if (pas === 0) return faces.length > 0 ? `Tu es dessus. Tu y reviens avec ${phraseFaces(faces)}.` : "Tu es dessus.";
  const loin = `À ${pluriel(pas, "case", "cases")} de toi`;
  const payer = peage === null ? "" : `, en payant ${pluriel(peage, "pièce", "pièces")} au Tournesol`;
  if (faces.length > 0 && compteConnu(de)) return `${loin}${payer}. Ton dé peut t’y arrêter.`;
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
  /** Les cases de ce chemin, à tracer sur la carte. Null si aucune route n’y mène. */
  trajet: IdCase[] | null;
}

/** Ce que rapportera une Graine : « 3 pièces, puis 5, puis 8 », ou un montant fixe là où les Pousses ne grandissent pas. Doublé le soir. */
export function tarifPousse(etat: EtatPublic, plateau: Plateau): string {
  const soir = etat.plateau.crepuscule ? MONTANTS.soir : 1;
  const montants = poussesGrandissent(plateau) ? MONTANTS.stades : [MONTANTS.peage];
  return montants.map((n, i) => `${n * soir}${i === 0 ? "\u00A0pièces" : ""}`).join(", puis ");
}

/** Tout ce qu’on peut dire d’une case touchée. `montre` : ce que la télé a déjà montré, jamais plus. */
export function ficheDeCase(etat: EtatPublic, plateau: Plateau, montre: Cliche, moi: JoueurPublic, id: IdCase): FicheDeCase | null {
  const c = plateau.cases.find((x) => x.id === id);
  if (!c) return null;
  const pseudo = (j: string) => etat.joueurs.find((x) => x.id === j)?.pseudo ?? "un joueur";
  const { citerne, pousses } = montre.decor;
  const tournesol = tournesolDeMonDe(etat, moi.id, montre.decor.tournesol);
  const prix = moi.prixBlink ?? etat.plateau.prixBlink;
  const notes: NoteCase[] = [];
  if (montre.caseBlink === id) {
    const manque = prix - moi.pieces;
    notes.push({ genre: "blink", texte: `Le Blink est ici\u00A0: ${pluriel(prix, "pièce", "pièces")}. ${manque > 0 ? `Il t’en manque ${manque}.` : "Passer dessus suffit pour l’acheter."}` });
  }
  for (const piege of (etat.pieges ?? []).filter((x) => x.caseId === id)) {
    const qui = piege.poseurId === moi.id ? "toi" : pseudo(piege.poseurId);
    notes.push({ genre: "piege", texte: `Peau de banane ${elision(qui)}${qui}\u00A0: ${signe(-MONTANTS.banane)}\u00A0pièces pour qui s’y arrête.` });
  }
  const pousse = pousses.find((x) => x.caseId === id);
  if (pousse) {
    const { peage, stade } = pousse;
    const suite = poussesGrandissent(plateau) && stade < 3 ? " Elle grandit à chaque tour." : "";
    notes.push({ genre: "pousse", texte: (pousse.joueurId === moi.id ? `Ta Pousse\u00A0: les autres te versent ${peage}\u00A0pièces en passant.` : `Pousse ${elision(pseudo(pousse.joueurId))}${pseudo(pousse.joueurId)}\u00A0: passer dessus coûte ${peage}\u00A0pièces.`) + suite });
  }
  const navettes = navettesDeMonDe(etat, moi.id);
  for (const l of plateau.liens.filter((x) => x.de === id && x.navette !== undefined && navettes.includes(x.navette))) {
    const quartier = plateau.cases.find((x) => x.id === l.vers)?.quartier;
    notes.push({ genre: "navette", texte: `Une navette en part${quartier ? ` vers ${LIBELLE_QUARTIER[quartier]}` : ""}, pour une seule case de ton dé.` });
  }
  const de = monDe(etat, moi);
  const sol = dansMonSens(plateau, de);
  const peutTourner = estArrivee(etat, palierTournesol(plateau)) && moi.pieces >= (etat.plateau.tournesol?.prix ?? MONTANTS.tournesol);
  const ici = montre.positions[moi.id] ?? null;
  const proches = navettesAPortee(sol, ici, navettes, tournesol, pasMax(de));
  const chemin = cheminVers(sol, ici, id, proches, tournesol, peutTourner, de);
  return {
    id,
    type: c.type,
    titre: titreCase(c.type),
    effet: effetCase(c.type, { citerne, crepuscule: !!etat.plateau.crepuscule, prixBlink: prix }) + (HALTES.has(c.type) ? " Tu peux y entrer même en passant." : ""),
    notes,
    occupants: etat.joueurs.filter((j) => montre.positions[j.id] === id),
    chemin: phraseChemin(chemin, de),
    trajet: de.arriere && chemin.faces.length === 0 ? null : cheminCourt(sol, ici, id, proches, chemin.peage === null ? tournesol : null),
  };
}
