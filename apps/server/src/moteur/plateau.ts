// Graphe du plateau : routes possibles, distances, navettes. S’appuie sur le plateau de @blink/shared.
import {
  PLATEAU_ANNEAU_NAVETTES,
  PLATEAU_POTAGER_SATURNE,
  navetteOuverteAuTour,
  type CoteTournesol,
  type IdCase,
  type Plateau,
  type TypeCase,
} from "@blink/shared";

export type Sens = "avant" | "arriere";

export interface Arete {
  vers: IdCase;
  /** Navette qui doit être ouverte pour emprunter cette arête, ou null. */
  navette: number | null;
  /** Côté que doit regarder le Grand Tournesol, ou null. Ne compte qu’en avant. */
  aiguillage: CoteTournesol | null;
}

export class GraphePlateau {
  readonly suivants = new Map<IdCase, Arete[]>();
  readonly precedents = new Map<IdCase, Arete[]>();
  readonly types = new Map<IdCase, TypeCase>();
  readonly ids: IdCase[];
  readonly emplacementsBlink: IdCase[];
  /** Vols directs d’un quai à l’autre : « P03>P24 » → numéro de la navette. */
  private readonly vols = new Map<string, number>();
  /** Le plateau a une Clairière avec son Tournesol, et une Citerne. */
  readonly aUnAiguillage: boolean;
  readonly aUneCiterne: boolean;
  /** Distances depuis une case, calculées à la première demande : le plateau ne change jamais. */
  private readonly distances = new Map<string, Map<IdCase, number>>();

  constructor(readonly plateau: Plateau = PLATEAU_ANNEAU_NAVETTES) {
    this.ids = plateau.cases.map((c) => c.id);
    for (const c of plateau.cases) {
      this.suivants.set(c.id, []);
      this.precedents.set(c.id, []);
      this.types.set(c.id, c.type);
    }
    for (const lien of plateau.liens) {
      this.suivants.get(lien.de)?.push({ vers: lien.vers, navette: lien.navette ?? null, aiguillage: lien.aiguillage ?? null });
      if (lien.navette !== undefined && !/^N\d/.test(lien.vers)) this.vols.set(`${lien.de}>${lien.vers}`, lien.navette);
      if (lien.sensUnique) continue; // place de départ, vaisseau : jamais à reculons
      // À reculons, on part de `vers` et on arrive en `de` ; seule `navetteRetour` restreint ce sens.
      this.precedents.get(lien.vers)?.push({ vers: lien.de, navette: lien.navetteRetour ?? null, aiguillage: null });
    }
    this.emplacementsBlink = [...plateau.emplacementsBlink];
    this.aUnAiguillage = plateau.liens.some((l) => l.aiguillage !== undefined);
    this.aUneCiterne = plateau.cases.some((c) => c.type === "citerne");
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

  /** Numéro de la navette prise en allant de `de` à `vers` (vol direct, ou entrée sur une case de navette), sinon null. */
  navetteDuPas(de: IdCase, vers: IdCase): number | null {
    return this.vols.get(`${de}>${vers}`) ?? (this.navetteDeCase(de) === null ? this.navetteDeCase(vers) : null);
  }

  /** Vrai si ce pas est un vol de vaisseau (animation longue à la télé). */
  estVol(de: IdCase, vers: IdCase): boolean {
    return this.vols.has(`${de}>${vers}`);
  }

  /** Le plateau a-t-il des navettes (cases suspendues ou vols directs) ? */
  aDesNavettes(): boolean {
    return this.vols.size > 0 || this.ids.some((id) => this.navetteDeCase(id) !== null);
  }

  /**
   * Case à utiliser pour un instantané enregistré avant un changement de plateau : la même si elle existe encore,
   * l’arrivée du vaisseau pour une ancienne case de navette (N1a, N1b… vers l’arrivée de la navette 1), sinon le départ.
   */
  caseValide(id: IdCase): IdCase {
    if (this.existe(id)) return id;
    const navette = this.navetteDeCase(id);
    const vol = this.plateau.liens.find((l) => l.navette !== undefined && l.navette === navette);
    return vol?.vers ?? (this.ids[0] as IdCase);
  }

  /** Cases où un effet peut déposer un pion (la place de départ n’en fait pas partie). */
  destinations(): IdCase[] {
    return this.ids.filter((id) => this.type(id) !== "depart");
  }

  /**
   * Sorties d’une case, navettes fermées exclues. Celles du Grand Tournesol y sont toutes, avec leur côté : c’est au moteur
   * de dire laquelle est ouverte, et laquelle se paie (route-moteur.ts).
   */
  sorties(depuis: IdCase, sens: Sens, ouvertes: ReadonlySet<number>): Arete[] {
    // La place de départ n’a pas d’arrière : un Demi-tour y sort quand même par l’avant.
    const table = sens === "avant" || this.types.get(depuis) === "depart" ? this.suivants : this.precedents;
    return (table.get(depuis) ?? []).filter((a) => a.navette === null || ouvertes.has(a.navette));
  }

  /** `cote` : sortie de la Clairière ouverte, ou null si les deux le sont. */
  private aretes(sens: Sens, depuis: IdCase, ouvertes: ReadonlySet<number>, cote: CoteTournesol | null): IdCase[] {
    return this.sorties(depuis, sens, ouvertes)
      .filter((a) => cote === null || a.aiguillage === null || a.aiguillage === cote)
      .map((a) => a.vers);
  }

  /** Cases atteignables en un pas depuis `depuis` sans rien payer (navettes fermées exclues) : plus d’une = embranchement. */
  suivantsOuverts(depuis: IdCase, sens: Sens, ouvertes: ReadonlySet<number>, cote: CoteTournesol | null = null): IdCase[] {
    return [...new Set(this.aretes(sens, depuis, ouvertes, cote))];
  }

  /** Toutes les suites de `longueur` cases à partir de `depart` (départ exclu), sans rien payer au Tournesol. */
  routes(depart: IdCase, longueur: number, sens: Sens, ouvertes: ReadonlySet<number>, cote: CoteTournesol | null = null): IdCase[][] {
    const resultats: IdCase[][] = [];
    const parcourir = (noeud: IdCase, reste: number, chemin: IdCase[]): void => {
      if (reste === 0) {
        resultats.push(chemin);
        return;
      }
      for (const suite of this.aretes(sens, noeud, ouvertes, cote)) parcourir(suite, reste - 1, [...chemin, suite]);
    };
    parcourir(depart, longueur, []);
    return resultats;
  }

  /**
   * Nombre de cases de `a` à `b`, 99 si inaccessible. Navettes et Tournesol tous ouverts : c’est la plus petite distance
   * possible, celle qui garantit qu’un Blink n’est jamais posé trop près d’un joueur, quel que soit le tour.
   */
  distance(a: IdCase, b: IdCase, sens: Sens = "avant"): number {
    const cle = `${sens}${a}`;
    let depuis = this.distances.get(cle);
    if (!depuis) {
      depuis = this.toutesDistances(a, sens);
      this.distances.set(cle, depuis);
    }
    return depuis.get(b) ?? 99;
  }

  private toutesDistances(a: IdCase, sens: Sens): Map<IdCase, number> {
    const toutes = new Set([1, 2, 3]);
    const vus = new Map<IdCase, number>([[a, 0]]);
    let front: IdCase[] = [a];
    for (let k = 1; front.length > 0; k++) {
      const prochain: IdCase[] = [];
      for (const n of front) {
        for (const m of this.aretes(sens, n, toutes, null)) {
          if (vus.has(m)) continue;
          vus.set(m, k);
          prochain.push(m);
        }
      }
      front = prochain;
    }
    return vus;
  }

  /**
   * Recule de `n` cases sans emprunter de navette, pour l’événement Recul. Là où deux routes se rejoignent, le premier lien
   * du plateau gagne : l’anneau principal, ou l’entrée d’une boucle, jamais la Clairière ni la route extérieure.
   */
  reculerSurAnneau(depart: IdCase, n: number): IdCase {
    let courant = depart;
    for (let i = 0; i < n; i++) {
      const prec = (this.precedents.get(courant) ?? []).find((a) => a.navette === null);
      if (!prec) break;
      courant = prec.vers;
    }
    return courant;
  }

  /** Une case située à `k` cases devant `depart`, en suivant au hasard les arêtes (navettes et Tournesol tous ouverts). */
  caseDevant(depart: IdCase, k: number, choisir: <T>(liste: readonly T[]) => T): IdCase {
    const toutes = new Set([1, 2, 3]);
    let courant = depart;
    for (let i = 0; i < k; i++) {
      const suites = this.aretes("avant", courant, toutes, null);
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
