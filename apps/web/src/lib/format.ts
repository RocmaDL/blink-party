const NBSP = " ";

/** « 23 h 40 » avec espaces insécables. */
export function formaterHeure(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}${NBSP}h${NBSP}${m}`;
}

export function pluriel(n: number, un: string, plusieurs: string): string {
  return `${n}${NBSP}${Math.abs(n) > 1 ? plusieurs : un}`;
}

/** « 3,5 » : virgule française. Les milliers prennent U+00A0, seule espace insécable des polices (DESIGN.md §3). */
export function nombre(n: number): string {
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 1 }).replace(/\u202F/g, "\u00A0");
}

/** Le serveur écrit des espaces ordinaires avant « : ; ? ! » et après un nombre : on les rend insécables à l’affichage. */
export function insecables(texte: string): string {
  return texte.replace(/ ([:;?!»])/g, "\u00A0$1").replace(/« /g, "«\u00A0").replace(/(\d) (?=\p{L})/gu, "$1\u00A0");
}

/** « la Station » donne « Station », « l’Observatoire » donne « Observatoire ». */
export const sansArticle = (nom: string): string => nom.replace(/^(le |la |l’)/i, "");

/** « de » ou « d’ » devant un pseudo : « Au tour de Léa », « Au tour d’Inès ». Le h reste aspiré, on ne peut pas savoir. */
export const de = (nom: string): string => (/^[aàâäeéèêëiîïoôöuùûüæœ]/i.test(nom.trim()) ? "d’" : "de ");

/** Nombre signé avec le vrai signe moins (U+2212). */
export function signe(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}

export function secondesRestantes(finA: number | null, maintenant: number): number | null {
  if (finA === null) return null;
  return Math.max(0, Math.ceil((finA - maintenant) / 1000));
}

export function rangOrdinal(rang: number): string {
  return rang === 1 ? "1er" : `${rang}e`;
}
