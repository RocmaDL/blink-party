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
