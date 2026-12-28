// Lecture tolérante du manifeste des sons (`/son/manifeste.json`, généré par outils/son).

export interface EntreeManifeste {
  fichier: string;
  boucle?: boolean;
  volume?: number;
  /** Décibels retirés à la musique pendant ce son. */
  baisseDb?: number;
  dureeS?: number;
}
export type Manifeste = Record<string, EntreeManifeste>;

/** Lit un manifeste brut, en ignorant tout ce qui n’a pas la forme attendue. */
export function lireManifeste(brut: unknown): Manifeste {
  const sortie: Manifeste = {};
  if (typeof brut !== "object" || brut === null) return sortie;
  for (const [cle, v] of Object.entries(brut as Record<string, unknown>)) {
    if (typeof v !== "object" || v === null) continue;
    const o = v as Record<string, unknown>;
    if (typeof o.fichier !== "string" || !/^[\w.-]+$/.test(o.fichier)) continue;
    sortie[cle] = {
      fichier: o.fichier,
      boucle: o.boucle === true,
      volume: typeof o.volume === "number" && o.volume >= 0 && o.volume <= 1.5 ? o.volume : 1,
      ...(typeof o.baisse_db === "number" && o.baisse_db > 0 && o.baisse_db <= 24 ? { baisseDb: o.baisse_db } : {}),
      ...(typeof o.duree_s === "number" && o.duree_s > 0 ? { dureeS: o.duree_s } : {}),
    };
  }
  return sortie;
}
