// Graphe du plateau : routes possibles, distances, navettes. S’appuie sur le plateau de @blink/shared.
import {
  PLATEAU_ANNEAU_NAVETTES,
  PLATEAU_POTAGER_SATURNE,
  navetteOuverteAuTour,
  type IdCase,
  type Plateau,
  type TypeCase,
} from "@blink/shared";

export type Sens = "avant" | "arriere";

interface Arete {
  vers: IdCase;
  /** Navette qui doit être ouverte pour emprunter cette arête, ou null. */
  navette: number | null;
}

export class GraphePlateau {
  readonly suivants = new Map<IdCase, Arete[]>();
  readonly precedents = new Map<IdCase, Arete[]>();
  readonly types = new Map<IdCase, TypeCase>();
  readonly ids: IdCase[];
  readonly emplacementsBlink: IdCase[];

  constructor(readonly plateau: Plateau = PLATEAU_ANNEAU_NAVETTES) {
    this.ids = plateau.cases.map((c) => c.id);
    for (const c of plateau.cases) {
      this.suivants.set(c.id, []);
      this.precedents.set(c.id, []);
      this.types.set(c.id, c.type);
    }
    for (const lien of plateau.liens) {
      this.suivants.get(lien.de)?.push({ vers: lien.vers, navette: lien.navette ?? null });
      // À reculons, on part de `vers` et on arrive en `de` ; seule `navetteRetour` restreint ce sens.
      this.precedents.get(lien.vers)?.push({ vers: lien.de, navette: lien.navetteRetour ?? null });
    }
    this.emplacementsBlink = [...plateau.emplacementsBlink];
  }

  type(id: IdCase): TypeCase {
    const t = this.types.get(id);
    if (!t) throw new Error(`Case inconnue : ${id}`);
    return t;
  }

  existe(id: string): boolean {
    return this.types.has(id);
  }

  /** Numéro de la navette dont fait partie la case (N1a, N1b → 1), ou null pour une case d’anneau. */
  navetteDeCase(id: IdCase): number | null {
    const m = /^N(\d+)[a-z]$/.exec(id);
    return m ? Number(m[1]) : null;
  }

  private aretes(sens: Sens, depuis: IdCase, ouvertes: ReadonlySet<number>): IdCase[] {
    const table = sens === "avant" ? this.suivants : this.precedents;
    return (table.get(depuis) ?? []).filter((a) => a.navette === null || ouvertes.has(a.navette)).map((a) => a.vers);
  }

  /** Cases atteignables en un pas depuis `depuis` (navettes fermées exclues) : plus d’une = embranchement. */
  suivantsOuverts(depuis: IdCase, sens: Sens, ouvertes: ReadonlySet<number>): IdCase[] {
    return [...new Set(this.aretes(sens, depuis, ouvertes))];
  }

  /** Toutes les suites de `longueur` cases à partir de `depart` (départ exclu). */
  routes(depart: IdCase, longueur: number, sens: Sens, ouvertes: ReadonlySet<number>): IdCase[][] {
    const resultats: IdCase[][] = [];
    const parcourir = (noeud: IdCase, reste: number, chemin: IdCase[]): void => {
      if (reste === 0) {
        resultats.push(chemin);
        return;
      }
      for (const suite of this.aretes(sens, noeud, ouvertes)) parcourir(suite, reste - 1, [...chemin, suite]);
    };
    parcourir(depart, longueur, []);
    return resultats;
  }

  /** Nombre de cases de `a` à `b` (navettes toutes ouvertes), 99 si inaccessible. */
  distance(a: IdCase, b: IdCase, sens: Sens = "avant"): number {
    if (a === b) return 0;
    const toutes = new Set([1, 2, 3]);
    const vus = new Set<IdCase>([a]);
    let front: IdCase[] = [a];
    let k = 0;
    while (front.length > 0) {
      k++;
      const prochain: IdCase[] = [];
      for (const n of front) {
        for (const m of this.aretes(sens, n, toutes)) {
          if (m === b) return k;
          if (!vus.has(m)) {
            vus.add(m);
            prochain.push(m);
          }
        }
      }
      front = prochain;
    }
    return 99;
  }

  /** Recule de `n` cases sur l’anneau principal (sans emprunter de navette), pour l’événement Recul. */
  reculerSurAnneau(depart: IdCase, n: number): IdCase {
    let courant = depart;
    for (let i = 0; i < n; i++) {
      const prec = (this.precedents.get(courant) ?? []).find((a) => a.navette === null);
      if (!prec) break;
      courant = prec.vers;
    }
    return courant;
  }

  /** Une case située à `k` cases devant `depart`, en suivant au hasard les arêtes (navettes toutes ouvertes). */
  caseDevant(depart: IdCase, k: number, choisir: <T>(liste: readonly T[]) => T): IdCase {
    const toutes = new Set([1, 2, 3]);
    let courant = depart;
    for (let i = 0; i < k; i++) {
      const suites = this.aretes("avant", courant, toutes);
      if (suites.length === 0) break;
      courant = choisir(suites);
    }
    return courant;
  }
}

export { navetteOuverteAuTour };

/** Renvoie le graphe d’un plateau sérialisé, ou null si son identifiant est inconnu. */
export function graphePourPlateauId(id: string | undefined): GraphePlateau | null {
  switch (id) {
    case PLATEAU_POTAGER_SATURNE.id:
      return new GraphePlateau(PLATEAU_POTAGER_SATURNE);
    case PLATEAU_ANNEAU_NAVETTES.id:
      return new GraphePlateau(PLATEAU_ANNEAU_NAVETTES);
    default:
      return null;
  }
}

/** Instance par défaut du plateau du jeu. */
export const GRAPHE = new GraphePlateau(PLATEAU_POTAGER_SATURNE);
