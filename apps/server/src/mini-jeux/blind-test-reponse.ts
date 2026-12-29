// Blind test : jugement d’une réponse tapée sur le téléphone. Un seul champ libre : on y cherche les deux moitiés de la
// réponse (le titre et l’artiste ; pour un écran, l’œuvre et le bonus), dans n’importe quel ordre, en une ou plusieurs
// fois. Tolérés : accents, casse, ponctuation, articles, « feat. », mots collés ou coupés, fautes de frappe selon la
// longueur, orthographe à l’oreille (« chakira »). Refusés : un mot courant perdu dans une phrase, et tout ce qui est le nom
// d’un AUTRE morceau du catalogue (« dancing queen » n’est pas Queen). Fonctions pures : aucun hasard, aucune horloge.
import type { MorceauBlindTest } from "./blind-test-catalogues/types.js";

/** `principal` : le titre, ou l’œuvre. `second` : l’artiste ; pour un écran, l’interprète ou le titre de la chanson. */
export type Moitie = "principal" | "second";

export type CibleReponse = Pick<MorceauBlindTest, "titre" | "artiste" | "autresTitres" | "autresArtistes" | "oeuvre" | "autresOeuvres">;

export interface Jugement {
  principal: boolean;
  second: boolean;
  /** Une moitié pas trouvée mais toute proche : « Presque ! ». */
  presque: Moitie | null;
}

/** Noms du catalogue sous leur forme comparable, sans espaces. */
export type NomsConnus = ReadonlySet<string>;

const ARTICLES = new Set(["the", "le", "la", "les", "l", "un", "une", "a"]);
/** Mots qui relient sans rien dire. « feat. » compris : l’invité, lui, est une réponse. */
const LIAISONS = new Set(["and", "et", "feat", "ft", "featuring", "n"]);
/** Ce qu’on tape autour d’une réponse : « je crois que c’est … de … ». */
const REMPLISSAGE = new Set(
  "c est cest ca de du des d la le les l un une par avec dans pour sur the a an by of from in is it chanson musique titre artiste chanteur chanteuse groupe film serie tele disney pixar netflix dessin anime animee manga emission jeu video generique bo ost theme je crois pense que qu moi euh ben bah oui non trop facile version original originale".split(" "),
);

/** Mots de tous les jours : jamais lus comme la faute de frappe d’un nom (« image » n’est pas « Imagine », ni « rock » « Rocky »). */
const COURANTS = new Set(
  "music musique dessin dessins image rock rap pop disco belle beau bien papa maman danse dance amour ami amis amie toujours encore jamais monde vie nuit jour coeur temps femme homme fille garcon enfant soleil lune mer ciel terre feu eau maison voiture route ville france paris bonjour salut merci aucune idee sais pas rien tout toute bon bonne nouveau noel fete soir matin ete hiver voix mot mots main yeux tete roi reine prince lion tigre chat chien ange diable guerre paix marche monte tombe parle chante aime aimer pense love baby night day girl boy man woman men world time life heart happy crazy party sing song king queen star stars fire water dream dreams sweet hello goodbye believe relax game games walk run jump dead live home house street summer winter blue black white red gold money friend friends free good bad best your you what who why how when where the my me".split(" "),
);

const ouvrir = (texte: string): string =>
  texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o");

/** Mots comparables : minuscules, sans accents ni ponctuation, liaisons ôtées. « Y.M.C.A. » → « ymca ». */
export function motsDe(texte: string): string[] {
  return ouvrir(texte)
    .replace(/\b(\p{L})\.(?=\p{L}\b)/gu, "$1")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((m) => m && !LIAISONS.has(m));
}

/** Un nom du catalogue sous sa forme comparable : sans parenthèses (sauf s’il n’y a qu’elles) ni article de tête (« a-ha » garde le sien). */
export function normaliser(texte: string): string {
  const sans = texte.replace(/\s*[([][^)\]]*[)\]]/g, " ");
  const mots = motsDe(/[\p{L}\p{N}]/u.test(sans) ? sans : texte);
  if (mots.length > 1 && ARTICLES.has(mots[0] as string) && mots.slice(1).join("").length > 2) mots.shift();
  return mots.join(" ");
}

const coller = (texte: string): string => texte.replace(/ /g, "");

/** Distance d’édition avec transposition de deux lettres voisines (Damerau, version « alignement optimal »). */
export function distance(a: string, b: string): number {
  if (a === b) return 0;
  const n = a.length;
  const m = b.length;
  if (!n) return m;
  if (!m) return n;
  let avant: number[] = [];
  let prec: number[] = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cour: number[] = [i];
    for (let j = 1; j <= m; j++) {
      const cout = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min((prec[j] as number) + 1, (cour[j - 1] as number) + 1, (prec[j - 1] as number) + cout);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, (avant[j - 2] as number) + 1);
      cour.push(v);
    }
    avant = prec;
    prec = cour;
  }
  return prec[m] as number;
}

/** Fautes tolérées selon la longueur du nom cherché : aucune pour un nom très court, une seule pour un mot isolé un peu court. */
function tolerance(longueur: number, unMot = false): number {
  if (longueur <= 3) return 0;
  if (longueur <= 6 || (unMot && longueur <= COURT)) return 1;
  if (longueur <= 11) return 2;
  if (longueur <= 17) return 3;
  return 4;
}

/** Les mêmes mots reviennent sans cesse : on ne réécoute pas. */
const entendus = new Map<string, string>();

/** À l’oreille : « chakira » et « Shakira », « jaja » et « Djadja », « kween » et « queen » donnent la même chose. */
export function oreille(colle: string): string {
  const deja = entendus.get(colle);
  if (deja !== undefined) return deja;
  if (entendus.size > 2_000) entendus.clear();
  const son = colle
    .replace(/ques?$/, "k")
    .replace(/ph/g, "f")
    .replace(/sch|sh|ch/g, "x")
    .replace(/th/g, "t")
    .replace(/dj/g, "j")
    .replace(/ck|qu|q|c(?=[aou])|c(?=[^eiyx]|$)/g, "k")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/kw|kou(?=[ei])/g, "k")
    .replace(/eau|au/g, "o")
    .replace(/ou|oo/g, "u")
    .replace(/ee|ea|ie|y/g, "i")
    .replace(/ai|ei/g, "e")
    .replace(/z/g, "s")
    .replace(/w/g, "v")
    .replace(/h/g, "")
    .replace(/(.)\1+/g, "$1")
    .replace(/(?<=..)[est]$/, "");
  entendus.set(colle, son);
  return son;
}

/** Un nom d’un seul mot court et tapé de travers, perdu au milieu d’autres mots, ne prouve rien. */
const COURT = 8;

/**
 * Noms du catalogue qui sont aussi des mots de tous les jours : même bien écrits, ils ne comptent pas dans une phrase. Les
 * autres si : « queen we are the champions » trouve Queen, même sur une autre de ses chansons.
 */
const ORDINAIRES = new Set(
  "africa alibi barbie basique believe believer bella belle blue boheme boulette boum cher dommage enemy era espresso festin fievre flowers friends frozen gendarme golden got grease grenade happy haut house images imagine italiano lady lol lumiere mercredi mia musique portal reality sud sweden tangled toxic umbrella up warriors weekend world zombie".split(" "),
);

interface Prise {
  de: number;
  a: number;
}

/** Une moitié à trouver : ses noms acceptés, sous forme comparable. */
interface Nom {
  mots: string[];
  colle: string;
  oreille: string;
  /** Assez de mots d’un long nom : « wake me up before you go » pour « … go go ». */
  court: Forme | null;
}

/** Une écriture à comparer, collée, et ce qu’elle donne à l’oreille. */
type Forme = Pick<Nom, "colle" | "oreille">;

function versionCourte(mots: readonly string[]): Forme | null {
  if (mots.length < 4) return null;
  const debut = mots.slice(0, Math.ceil(mots.length * 0.7)).join("");
  return debut.length >= 10 ? { colle: debut, oreille: oreille(debut) } : null;
}

const nomsDe = (textes: readonly string[]): Nom[] => {
  const vus = new Set<string>();
  const noms: Nom[] = [];
  for (const t of textes) {
    const n = normaliser(t);
    const colle = coller(n);
    if (!colle || vus.has(colle)) continue;
    vus.add(colle);
    const mots = n.split(" ");
    noms.push({ mots, colle, oreille: oreille(colle), court: versionCourte(mots) });
  }
  return noms;
};

/** Un seul groupe, dont le nom porte une virgule ou « & » : chacun de ses mots ne vaut pas l’artiste (« fire » pour September). */
const INSEPARABLES = new Set(["Earth, Wind & Fire"]);

/** Les artistes acceptés : le nom entier, chaque nom de `artiste` (séparés par « , & feat. x et »), et les autres noms. */
export function artistesAcceptes(cible: Pick<CibleReponse, "artiste" | "autresArtistes">): string[] {
  const noms = INSEPARABLES.has(cible.artiste) ? [] : cible.artiste.split(/,|&|\s+(?:feat\.?|ft\.?|featuring|x|et|and|vs\.?)\s+/i);
  return [...new Set([cible.artiste, ...noms, ...(cible.autresArtistes ?? [])].map((n) => n.trim()))].filter((n) => normaliser(n).length >= 2);
}

interface Attendu {
  principal: Nom[];
  second: Nom[];
  /** Mots qui ont un rapport avec le morceau : leur présence à côté d’un nom ne surprend pas. */
  famille: Set<string>;
  tous: Set<string>;
}

const memoire = new WeakMap<CibleReponse, Attendu>();

function attendu(cible: CibleReponse): Attendu {
  const deja = memoire.get(cible);
  if (deja) return deja;
  const titres = nomsDe([cible.titre, ...(cible.autresTitres ?? [])]);
  const artistes = nomsDe(artistesAcceptes(cible));
  const oeuvres = cible.oeuvre === undefined ? null : nomsDe([cible.oeuvre, ...(cible.autresOeuvres ?? [])]);
  const principal = oeuvres ?? titres;
  // Pour un écran, une chanson qui porte le nom de l’œuvre ne vaut pas en plus le bonus.
  const second = (oeuvres ? [...artistes, ...titres] : artistes).filter((n) => !oeuvres?.some((o) => o.colle === n.colle));
  const tous = [...titres, ...artistes, ...(oeuvres ?? [])];
  // La famille compte aussi ce qui est entre parenthèses : « Lady (Hear Me Tonight) » écrit en entier reste « Lady ».
  const ecrits = [cible.titre, cible.artiste, cible.oeuvre ?? "", ...(cible.autresTitres ?? []), ...(cible.autresArtistes ?? []), ...(cible.autresOeuvres ?? [])];
  const a: Attendu = { principal, second, famille: new Set(ecrits.flatMap(motsDe)), tous: new Set(tous.map((n) => n.colle)) };
  memoire.set(cible, a);
  return a;
}

/** Tous les noms du catalogue (titres, artistes, œuvres), pour ne jamais prendre l’un pour l’autre. */
export function nomsConnus(catalogue: readonly CibleReponse[]): NomsConnus {
  return new Set(catalogue.flatMap((c) => [...attendu(c).tous]));
}

/** Le passage `mots[de..a[` désigne-t-il ce nom ? 2 : exactement, 1 : avec des fautes tolérées, 0 : non. */
function ressemble(passage: string, nom: Forme, unMot: boolean): 0 | 1 | 2 {
  if (passage === nom.colle) return 2;
  const tol = tolerance(nom.colle.length, unMot);
  const ecart = Math.abs(passage.length - nom.colle.length);
  if (tol === 0 || ecart > 4 || COURANTS.has(passage)) return 0;
  if (ecart <= tol && distance(passage, nom.colle) <= tol) return 1;
  return nom.colle.length >= 5 && oreille(passage) === nom.oreille ? 1 : 0;
}

function trouver(mots: string[], noms: readonly Nom[], a: Attendu, connus: NomsConnus, prise: Prise | null): Prise | null {
  let mieux: (Prise & { note: number }) | null = null;
  for (const nom of noms) {
    const unMot = nom.mots.length === 1;
    const max = nom.mots.length + 2;
    for (let de = 0; de < mots.length; de++) {
      let passage = "";
      for (let fin = de + 1; fin <= Math.min(mots.length, de + max); fin++) {
        passage += mots[fin - 1] as string;
        if (prise && de < prise.a && fin > prise.de) continue;
        let note: number = ressemble(passage, nom, unMot);
        if (note === 0 && nom.court && ressemble(passage, nom.court, false) > 0) note = 1;
        if (note === 0) continue;
        // Une faute de frappe ne transforme pas un autre nom du catalogue en celui-ci (« belle » n’est pas « Bella »).
        if (note === 1 && connus.has(passage) && !a.tous.has(passage)) continue;
        if (autreNomAutour(mots, de, fin, a, connus)) continue;
        // Un mot court ne compte au milieu de mots étrangers que s’il est bien écrit, et n’est pas un mot de tous les jours.
        const net = (note === 2 || (nom.colle.length >= 5 && oreille(passage) === nom.oreille)) && !ORDINAIRES.has(nom.colle);
        if (unMot && nom.colle.length <= COURT && !net && !entourageConnu(mots, de, fin, a, prise)) continue;
        const total = note * 1000 + nom.colle.length;
        if (!mieux || total > mieux.note) mieux = { de, a: fin, note: total };
      }
    }
  }
  return mieux;
}

/** Ce passage est-il un morceau d’un autre nom plus long ? « wake me up » dans « wake me up before you go go ». */
function autreNomAutour(mots: string[], de: number, fin: number, a: Attendu, connus: NomsConnus): boolean {
  for (let i = 0; i <= de; i++) {
    for (let j = fin; j <= mots.length; j++) {
      if (i === de && j === fin) continue;
      const large = mots.slice(i, j).join("");
      if (connus.has(large) && !a.tous.has(large)) return true;
    }
  }
  return false;
}

/** Le reste de la réponse n’a rien d’étranger : du remplissage, l’autre moitié déjà trouvée, un mot du morceau. */
function entourageConnu(mots: string[], de: number, fin: number, a: Attendu, prise: Prise | null): boolean {
  const dansFamille = (m: string): boolean => a.famille.has(m) || [...a.famille].some((f) => f.length > 3 && (distance(f, m) <= tolerance(f.length) || oreille(f) === oreille(m)));
  return mots.every((m, i) => (i >= de && i < fin) || (prise && i >= prise.de && i < prise.a) || REMPLISSAGE.has(m) || dansFamille(m));
}

/** Proche sans y être : la moitié des lettres au moins, dans l’ordre d’un nom, ou un de ses mots distinctifs. */
function presqueTrouve(mots: string[], noms: readonly Nom[], a: Attendu, connus: NomsConnus): boolean {
  const colle = mots.join("");
  if (colle.length < 4 || (connus.has(colle) && !a.tous.has(colle))) return false;
  return noms.some((nom) => {
    if (nom.colle.length < 4) return false;
    if (distance(colle, nom.colle) <= Math.min(tolerance(nom.colle.length) + 2, Math.floor(nom.colle.length * 0.4))) return true;
    if (nom.mots.length < 2) return false;
    const vus = nom.mots.filter((m) => m.length > 2 && !REMPLISSAGE.has(m) && mots.some((x) => x.length > 2 && distance(x, m) <= tolerance(m.length)));
    return vus.join("").length >= Math.max(4, nom.colle.length / 2);
  });
}

/**
 * Ce que cette réponse trouve. `connus` : les noms de tout le catalogue (`nomsConnus`). `deja` : les moitiés déjà trouvées par
 * ce joueur. Quand la réponse se lit de deux façons, on garde celle qui lui apporte quelque chose : « La valse d’Amélie », après
 * « Amélie Poulain », est le titre de la chanson.
 */
export function juger(essai: string, cible: CibleReponse, connus: NomsConnus = new Set(), deja: Partial<Record<Moitie, unknown>> = {}): Jugement {
  const mots = motsDe(essai);
  if (mots.length === 0) return { principal: false, second: false, presque: null };
  const a = attendu(cible);
  // Les deux moitiés ne se servent pas des mêmes mots, sauf quand le titre EST le nom de l’artiste. On cherche dans les deux
  // sens : la première trouvée peut avoir pris un mot de l’autre, ou lever un doute sur elle.
  const p1 = trouver(mots, a.principal, a, connus, null);
  const s1 = trouver(mots, a.second, a, connus, p1) ?? (p1 && memeNom(a) ? p1 : null);
  const s2 = trouver(mots, a.second, a, connus, null);
  const p2 = trouver(mots, a.principal, a, connus, s2);
  const valeur = (p: Prise | null, s: Prise | null): number => Number(!!p) + Number(!!s) + 3 * (Number(!!p && !deja.principal) + Number(!!s && !deja.second));
  const [principal, second] = valeur(p1, s1) >= valeur(p2, s2) ? [p1, s1] : [p2, s2];
  // « Presque ! » se cherche dans ce qui n’a pas déjà servi.
  const pris = principal ?? second;
  const reste = pris ? mots.filter((_, i) => i < pris.de || i >= pris.a) : mots;
  let presque: Moitie | null = null;
  if (!principal && presqueTrouve(reste, a.principal, a, connus)) presque = "principal";
  else if (!second && presqueTrouve(reste, a.second, a, connus)) presque = "second";
  return { principal: principal !== null, second: second !== null, presque };
}

const memeNom = (a: Attendu): boolean => a.principal.some((p) => a.second.some((s) => s.colle === p.colle));
