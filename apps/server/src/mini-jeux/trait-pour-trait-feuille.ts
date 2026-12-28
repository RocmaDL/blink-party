// La feuille de « Trait pour trait », côté serveur : ce que le téléphone du dessinateur a envoyé, borné et remis en ordre.
// Tout message peut arriver deux fois, en retard ou dans le désordre : la feuille finit pareil.
import { decoderPoints, TRAIT_COULEURS, TRAIT_POINTS_MAX, TRAIT_POINTS_PAR_MESSAGE, TRAIT_TAILLES, TRAIT_TRAITS_MAX, type TraitDessine } from "@blink/shared";

/** Trois signes par point (`encoderPoints`). */
const SIGNES = 3;
/** Un trait dans la vue, sans son numéro ni ses points : {"id":,"couleur":0,"taille":0,"points":""} et sa virgule. */
const ENTOURAGE = 42;
/** Une vue fait 16 384 octets au plus ; joueurs, cases et réponses en prennent moins de 2 500. */
export const TRAIT_OCTETS_MAX = 13_800;

export type Portion = TraitDessine & { depuis: number };

interface TraitRecu extends TraitDessine {
  /** Points arrivés en avance, par rang : ils attendent que le trou se comble. */
  avance: Map<number, string>;
}

const entier = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export const estNumero = (v: unknown): v is number => entier(v, 0, Number.MAX_SAFE_INTEGER);

export function estPortion(v: unknown): v is Portion {
  if (typeof v !== "object" || v === null) return false;
  const p = v as Record<keyof Portion, unknown>;
  return (
    estNumero(p.id) &&
    entier(p.couleur, 0, TRAIT_COULEURS - 1) &&
    entier(p.taille, 0, TRAIT_TAILLES.length - 1) &&
    entier(p.depuis, 0, TRAIT_POINTS_MAX - 1) &&
    typeof p.points === "string" &&
    p.points.length >= SIGNES &&
    p.points.length <= TRAIT_POINTS_PAR_MESSAGE * SIGNES &&
    decoderPoints(p.points) !== null
  );
}

export class Feuille {
  private readonly traits = new Map<number, TraitRecu>();
  /** Traits annulés : une portion en retard ne les fait pas revenir. */
  private readonly annules = new Set<number>();
  /** Tout trait jusqu’à ce numéro a été effacé. */
  private efface = -1;
  private points = 0;
  private octets = 0;

  /** `rien` : déjà reçu, en avance ou annulé. `use` : le crayon est usé, tout n’a pas pu entrer. */
  ajouter(p: Portion): "change" | "rien" | "use" {
    if (p.id <= this.efface || this.annules.has(p.id)) return "rien";
    let trait = this.traits.get(p.id);
    if (!trait) {
      const poids = this.poidsVide(p.id);
      if (this.traits.size >= TRAIT_TRAITS_MAX || this.points >= TRAIT_POINTS_MAX || this.octets + poids + SIGNES > TRAIT_OCTETS_MAX) return "use";
      trait = { id: p.id, couleur: p.couleur, taille: p.taille, points: "", avance: new Map() };
      this.traits.set(p.id, trait);
      this.octets += poids;
    }
    const recus = trait.points.length / SIGNES;
    let use = false;
    for (let i = 0; i < p.points.length; i += SIGNES) {
      const rang = p.depuis + i / SIGNES;
      if (rang < recus || trait.avance.has(rang)) continue;
      if (this.points >= TRAIT_POINTS_MAX || this.octets + SIGNES > TRAIT_OCTETS_MAX) {
        use = true;
        break;
      }
      trait.avance.set(rang, p.points.slice(i, i + SIGNES));
      this.points++;
      this.octets += SIGNES;
    }
    let suite = recus;
    for (let point = trait.avance.get(suite); point !== undefined; point = trait.avance.get(suite)) {
      trait.points += point;
      trait.avance.delete(suite++);
    }
    return use ? "use" : suite > recus ? "change" : "rien";
  }

  annuler(id: number): boolean {
    if (id > this.efface) this.annules.add(id);
    return this.oter(id);
  }

  /** Efface tous les traits jusqu’à ce numéro compris. */
  effacer(jusqua: number): boolean {
    this.efface = Math.max(this.efface, jusqua);
    return [...this.traits.keys()].filter((id) => id <= jusqua).map((id) => this.oter(id)).includes(true);
  }

  /** Les traits visibles, dans l’ordre où ils ont été commencés. */
  lire(): TraitDessine[] {
    return [...this.traits.values()]
      .filter((t) => t.points !== "")
      .sort((a, b) => a.id - b.id)
      .map(({ id, couleur, taille, points }) => ({ id, couleur, taille, points }));
  }

  private poidsVide(id: number): number {
    return ENTOURAGE + String(id).length;
  }

  private oter(id: number): boolean {
    const trait = this.traits.get(id);
    if (!trait) return false;
    this.traits.delete(id);
    const n = trait.points.length / SIGNES + trait.avance.size;
    this.points -= n;
    this.octets -= n * SIGNES + this.poidsVide(id);
    return trait.points !== "";
  }
}
