// Blind test : jugement d’une réponse tapée sur le téléphone.
// Titre trouvé → tous les points ; artiste principal ou invité (feat.) → la moitié. On tolère les accents, la casse, la
// ponctuation, les articles en tête, « & / and / et », les espaces collés et quelques fautes de frappe (distance
// d’édition bornée selon la longueur). Fonctions pures : aucun hasard, aucune horloge.

export type Verdict = "titre" | "artiste" | "rate";

export interface CibleReponse {
  titre: string;
  artiste: string;
  invites?: readonly string[];
}

const ARTICLES = new Set(["the", "le", "la", "les", "l", "un", "une", "a"]);
const LIAISONS = new Set(["and", "et"]);

/** Forme comparable : minuscules, sans accents, sans parenthèses ni « feat. … », mots séparés par une espace. */
export function normaliser(texte: string): string {
  const mots = texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s*[([][^)\]]*[)\]]/g, " ")
    .replace(/\s(feat|ft|featuring)\b.*$/, " ")
    .replace(/[’']/g, " ")
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((m) => m && !LIAISONS.has(m));
  if (mots.length > 1 && ARTICLES.has(mots[0] as string)) mots.shift();
  return mots.join(" ");
}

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

/** Fautes tolérées selon la longueur de la cible : aucune pour un nom très court. */
function tolerance(longueur: number): number {
  if (longueur <= 3) return 0;
  if (longueur <= 6) return 1;
  if (longueur <= 12) return 2;
  return 3;
}

/** La réponse désigne-t-elle cette cible ? Égalité, fautes tolérées, espaces ignorées, ou cible citée en entier. */
export function correspond(essai: string, cible: string): boolean {
  const e = normaliser(essai);
  const c = normaliser(cible);
  if (!e || !c) return false;
  if (e === c) return true;
  const tol = tolerance(c.replace(/ /g, "").length);
  if (distance(e, c) <= tol) return true;
  if (distance(e.replace(/ /g, ""), c.replace(/ /g, "")) <= tol) return true;
  // « dedans de l2b » contient « dedans » : la cible citée en entier compte (cibles de 4 lettres ou plus).
  return c.length >= 4 && ` ${e} `.includes(` ${c} `);
}

/** Les artistes acceptés : chaque nom de `artiste` (séparés par « , & feat. x et ») et chaque invité. */
export function artistesAcceptes(cible: CibleReponse): string[] {
  const noms = cible.artiste.split(/,|&|\s+(?:feat\.?|ft\.?|featuring|x|et|and)\s+/i);
  return [...noms, ...(cible.invites ?? [])].map((n) => n.trim()).filter((n) => normaliser(n).length >= 2);
}

export function juger(essai: string, cible: CibleReponse): Verdict {
  if (correspond(essai, cible.titre)) return "titre";
  if (artistesAcceptes(cible).some((a) => correspond(essai, a))) return "artiste";
  return "rate";
}
