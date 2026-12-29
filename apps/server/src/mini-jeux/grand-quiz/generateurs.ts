// Grand quiz : questions générées à partir des pays (drapeaux, capitales, carte) et des calculs (maths), plus le tirage
// d’une question écrite. Tout le hasard vient de l’aléa passé.
import type { AleaMiniJeu } from "../contrat.js";
import { DRAPEAUX_VOISINS, drapeauxJumeaux } from "./drapeaux-voisins.js";
import { PAYS, type Continent, type Pays } from "./pays.js";
import type { ChoixQuiz, IdCategorieQuiz, Niveau, QuestionEcrite, QuestionQuiz, SupportQuiz } from "./question.js";

/** Élargissement des leurres : même continent, puis ces continents voisins, puis le monde. */
const VOISINS_CONTINENT: Record<Continent, readonly Continent[]> = {
  afrique: ["europe", "asie"],
  europe: ["afrique", "asie"],
  asie: ["europe", "oceanie", "afrique"],
  oceanie: ["asie"],
  "amerique-nord": ["amerique-sud"],
  "amerique-sud": ["amerique-nord"],
};

/** Mélange de Fisher-Yates sur une copie. */
export function melanger<T>(liste: readonly T[], alea: Pick<AleaMiniJeu, "entier">): T[] {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = alea.entier(0, i);
    [copie[i], copie[j]] = [copie[j] as T, copie[i] as T];
  }
  return copie;
}

/** Assemble une question : la bonne réponse et trois leurres, dans un ordre mélangé. */
function assembler(
  q: Omit<QuestionQuiz, "choix" | "bonne">,
  bonne: ChoixQuiz,
  leurres: readonly ChoixQuiz[],
  alea: AleaMiniJeu,
): QuestionQuiz {
  const choix = melanger([bonne, ...leurres.slice(0, 3)], alea) as QuestionQuiz["choix"];
  return { ...q, choix, bonne: choix.indexOf(bonne) as QuestionQuiz["bonne"] };
}

/** Pays posables à ce niveau : les connus au facile (leurres du même continent, connus ou non), les moins connus ensuite. */
function paysDuNiveau(niveau: Niveau, garder: (p: Pays) => boolean): Pays[] {
  return PAYS.filter((p) => garder(p) && (niveau === "facile" ? p.connu : !p.connu));
}

/**
 * Trois leurres crédibles pour `pays`, pris dans l’ordre des groupes : le même continent (au difficile, ses pays peu
 * connus d’abord, qu’on ne peut pas écarter d’office), puis les continents voisins ; le monde en dernier. `vu` = valeur affichée, jamais deux fois la même. `null` si moins de trois.
 */
function leurresPays(pays: Pays, niveau: Niveau, alea: AleaMiniJeu, valide: (p: Pays, pris: readonly Pays[]) => boolean, vu: (p: Pays) => string, prioritaires: readonly Pays[] = []): Pays[] | null {
  const voisins = VOISINS_CONTINENT[pays.continent];
  const groupes: Pays[][] = [PAYS.filter((p) => p.continent === pays.continent), PAYS.filter((p) => voisins.includes(p.continent))];
  if (niveau === "difficile") groupes.unshift(PAYS.filter((p) => p.continent === pays.continent && !p.connu));
  groupes.unshift([...prioritaires]);
  groupes.push([...PAYS]);
  const pris: Pays[] = [];
  const valeurs = new Set([vu(pays)]);
  for (const groupe of groupes) {
    for (const p of melanger(groupe, alea)) {
      if (pris.length === 3) return pris;
      if (!valide(p, pris) || valeurs.has(vu(p))) continue;
      valeurs.add(vu(p));
      pris.push(p);
    }
  }
  return pris.length === 3 ? pris : null;
}

function choisirPays(categorie: IdCategorieQuiz, niveau: Niveau, alea: AleaMiniJeu, dejaPosees: ReadonlySet<string>, garder: (p: Pays) => boolean): Pays | null {
  const candidats = paysDuNiveau(niveau, (p) => garder(p) && !dejaPosees.has(`${categorie}:${p.iso2}`));
  return candidats.length > 0 ? alea.choisir(candidats) : null;
}

/** Drapeaux : sens 1 (quel pays ?) ou sens 2 (quel drapeau ?) au hasard. Au difficile, un drapeau ressemblant parmi les leurres. */
export function questionDrapeaux(niveau: Niveau, alea: AleaMiniJeu, dejaPosees: ReadonlySet<string>): QuestionQuiz | null {
  const pays = choisirPays("drapeaux", niveau, alea, dejaPosees, () => true);
  if (!pays) return null;
  const groupe = DRAPEAUX_VOISINS.find((g) => g.includes(pays.iso2)) ?? [];
  // Au difficile seulement, les drapeaux ressemblants passent en tête des leurres ; au moyen, le même continent suffit.
  const prioritaires = niveau === "difficile" ? PAYS.filter((p) => p !== pays && groupe.includes(p.iso2)) : [];
  const leurres = leurresPays(pays, niveau, alea, (p, pris) => ![pays, ...pris].some((q) => drapeauxJumeaux(p.iso2, q.iso2)), (p) => p.nom, prioritaires);
  if (!leurres) return null;
  const base = { cle: `drapeaux:${pays.iso2}`, categorie: "drapeaux" as const, niveau };
  if (alea.suivant() < 0.5) {
    const support: SupportQuiz = { forme: "drapeau", iso2: pays.iso2 };
    return assembler({ ...base, enonce: "À quel pays est ce drapeau\u00a0?", support }, { texte: pays.nom }, leurres.map((p) => ({ texte: p.nom })), alea);
  }
  return assembler(
    { ...base, enonce: `Quel est le drapeau de ce pays\u00a0: ${pays.nom}\u00a0?`, support: { forme: "texte" } },
    { drapeau: pays.iso2 },
    leurres.map((p) => ({ drapeau: p.iso2 })),
    alea,
  );
}

const lettres = (x: string): string => x.normalize("NFD").toLowerCase().replace(/[^a-z]/g, "");

/** Capitale qui donne le pays (Djibouti, Alger, Mexico…) : l’un contient l’autre, ou ils commencent par les mêmes 4 lettres. */
export function capitaleHomonyme(p: Pays): boolean {
  if (!p.capitale) return false;
  const [nom, cap] = [lettres(p.nom), lettres(p.capitale)];
  return nom.includes(cap) || cap.includes(nom) || nom.slice(0, 4) === cap.slice(0, 4);
}

/** Capitales : la capitale d’un pays, ou parfois le pays d’une capitale. Jamais un pays à capitale contestée ou homonyme (leurre seulement). */
export function questionCapitales(niveau: Niveau, alea: AleaMiniJeu, dejaPosees: ReadonlySet<string>): QuestionQuiz | null {
  const aCapitale = (p: Pays): boolean => p.capitale !== null;
  const pays = choisirPays("capitales", niveau, alea, dejaPosees, (p) => aCapitale(p) && !capitaleHomonyme(p));
  if (!pays?.capitale) return null;
  const base = { cle: `capitales:${pays.iso2}`, categorie: "capitales" as const, niveau, support: { forme: "texte" } as const };
  if (alea.suivant() < 0.75) {
    const leurres = leurresPays(pays, niveau, alea, aCapitale, (p) => p.capitale ?? "");
    if (!leurres) return null;
    return assembler({ ...base, enonce: `Quelle est la capitale de ce pays\u00a0: ${pays.nom}\u00a0?` }, { texte: pays.capitale }, leurres.map((p) => ({ texte: p.capitale ?? "" })), alea);
  }
  const leurres = leurresPays(pays, niveau, alea, () => true, (p) => p.nom);
  if (!leurres) return null;
  return assembler({ ...base, enonce: `De quel pays ${pays.capitale} est la capitale\u00a0?` }, { texte: pays.nom }, leurres.map((p) => ({ texte: p.nom })), alea);
}

/** Carte : un pays surligné sur la carte du monde. */
export function questionCarte(niveau: Niveau, alea: AleaMiniJeu, dejaPosees: ReadonlySet<string>): QuestionQuiz | null {
  const pays = choisirPays("carte", niveau, alea, dejaPosees, (p) => p.surCarte);
  if (!pays) return null;
  const leurres = leurresPays(pays, niveau, alea, () => true, (p) => p.nom);
  if (!leurres) return null;
  return assembler(
    { cle: `carte:${pays.iso2}`, categorie: "carte", niveau, enonce: "Quel est ce pays\u00a0?", support: { forme: "carte", numerique: pays.numerique } },
    { texte: pays.nom },
    leurres.map((p) => ({ texte: p.nom })),
    alea,
  );
}

/** Un calcul : son texte, son résultat, et les erreurs typiques qui servent de leurres. */
interface Calcul {
  texte: string;
  resultat: number;
  erreurs: number[];
}

const pourcent = (p: number, n: number): string => `${p}\u00a0% de ${n}`;

function calculDuNiveau(niveau: Niveau, alea: AleaMiniJeu): Calcul {
  const e = (min: number, max: number): number => alea.entier(min, max);
  if (niveau === "facile") {
    const sorte = e(0, 2);
    if (sorte === 0) {
      const a = e(3, 9);
      const b = e(3, 9);
      return { texte: `${a} × ${b}`, resultat: a * b, erreurs: [a * (b + 1), a * (b - 1), (a + 1) * b, a * b + 1, a + b] };
    }
    if (sorte === 1) {
      const a = e(12, 99);
      const b = e(3, 9);
      return { texte: `${a} × ${b}`, resultat: a * b, erreurs: [a * b + 10, a * b - 10, a * (b + 1), a * (b - 1)] };
    }
    const p = alea.choisir([10, 25, 50]);
    const n = e(2, 20) * 20;
    const r = (p * n) / 100;
    return { texte: pourcent(p, n), resultat: r, erreurs: [10, 25, 50].filter((x) => x !== p).map((x) => (x * n) / 100).concat([r + 10, r * 2, n - r]) };
  }
  if (niveau === "moyen") {
    const sorte = e(0, 3);
    if (sorte === 0) {
      const a = e(2, 20);
      const b = e(2, 9);
      const c = e(2, 9);
      return { texte: `${a} + ${b} × ${c}`, resultat: a + b * c, erreurs: [(a + b) * c, a + b * c + 10, a + b * c - 10, a * b + c] };
    }
    if (sorte === 1) {
      const a = e(3, 9);
      const b = e(3, 9);
      const c = e(2, a * b - 2);
      return { texte: `${a} × ${b} − ${c}`, resultat: a * b - c, erreurs: [a * (b - c), a * b + c, a * b - c + 10, a * b - c - 10] };
    }
    if (sorte === 2) {
      const n = e(11, 25);
      return { texte: `${n}²`, resultat: n * n, erreurs: [n * 2, (n + 1) * (n + 1), (n - 1) * (n - 1), n * n + 10, n * n - 10] };
    }
    const p = alea.choisir([5, 15, 20, 30, 35, 40, 60, 75]);
    const n = e(2, 20) * 20;
    const r = (p * n) / 100;
    return { texte: pourcent(p, n), resultat: r, erreurs: [r + 10, r - 10, r + 5, n - r, (p * n) / 10] };
  }
  // Difficile : encore faisable de tête en 15 s.
  const sorte = e(0, 3);
  if (sorte === 0) {
    const a = e(12, 49);
    const b = e(11, Math.min(19, Math.floor(999 / a)));
    const r = a * b;
    return { texte: `${a} × ${b}`, resultat: r, erreurs: [r + 10, r - 10, a * (b + 1), a * (b - 1), (a + 1) * b, r + 100] };
  }
  if (sorte === 1) {
    const p = alea.choisir([15, 35, 45, 55, 65, 85]);
    const n = e(4, 30) * 20;
    const r = (p * n) / 100;
    return { texte: pourcent(p, n), resultat: r, erreurs: [r + 10, r - 10, r + 5, n - r, (p * n) / 10] };
  }
  if (sorte === 2) {
    const [a, b, c, d] = [e(3, 12), e(3, 12), e(3, 12), e(3, 12)];
    const r = a * b + c * d;
    return { texte: `${a} × ${b} + ${c} × ${d}`, resultat: r, erreurs: [(a * b + c) * d, a * (b + c) * d, r + 10, r - 10, a + b + c + d] };
  }
  const n = e(21, 31);
  return { texte: `${n}²`, resultat: n * n, erreurs: [n * 2, (n + 1) * (n + 1), (n - 1) * (n - 1), n * n + 10, n * n - 10] };
}

/** Maths : toujours disponible (assez de calculs différents pour une partie). */
export function questionMaths(niveau: Niveau, alea: AleaMiniJeu, dejaPosees: ReadonlySet<string>): QuestionQuiz | null {
  for (let essai = 0; essai < 50; essai++) {
    const calcul = calculDuNiveau(niveau, alea);
    const cle = `maths:${calcul.texte}`;
    if (dejaPosees.has(cle)) continue;
    // Leurres : erreurs typiques, positives, sous 1000 (affichées sans séparateur) et distinctes ; à défaut, des voisins du résultat.
    // Jamais les deux côtés d’une paire symétrique (±10, ±1…) : le résultat se devinerait comme leur milieu.
    const leurres: number[] = [];
    const prendre = (x: number): void => {
      const symetrique = leurres.includes(2 * calcul.resultat - x);
      if (leurres.length < 3 && Number.isInteger(x) && x > 0 && x < 1000 && x !== calcul.resultat && !leurres.includes(x) && !symetrique) leurres.push(x);
    };
    melanger(calcul.erreurs, alea).forEach(prendre);
    for (let d = 1; leurres.length < 3; d++) prendre(calcul.resultat + (alea.suivant() < 0.5 ? d : -d));
    return assembler(
      { cle, categorie: "maths", niveau, enonce: `Combien font ${calcul.texte}\u00a0?`, support: { forme: "calcul" } },
      { texte: String(calcul.resultat) },
      leurres.map((x) => ({ texte: String(x) })),
      alea,
    );
  }
  return null;
}

/** Une question écrite du niveau voulu, pas encore posée (`cle` = `categorie:index`). */
export function questionEcrite(categorie: IdCategorieQuiz, niveau: Niveau, alea: AleaMiniJeu, dejaPosees: ReadonlySet<string>, liste: readonly QuestionEcrite[]): QuestionQuiz | null {
  const possibles = liste.map((q, i) => ({ q, cle: `${categorie}:${i}` })).filter(({ q, cle }) => q.niveau === niveau && !dejaPosees.has(cle));
  if (possibles.length === 0) return null;
  const { q, cle } = alea.choisir(possibles);
  return assembler({ cle, categorie, niveau, enonce: q.question, support: { forme: "texte" } }, { texte: q.bonne }, q.leurres.map((texte) => ({ texte })), alea);
}
