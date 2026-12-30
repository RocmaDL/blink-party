// La lecture du dessin sur la télé. En direct : les points d’une vue s’étalent jusqu’à la suivante, le trait avance au lieu
// de sauter. En reprise : tout le dessin repasse, trait par trait. Sur la grande feuille, un crayon suit la tête de lecture.
import { TRAIT_GOMME, TRAIT_GRILLE } from "@blink/shared";
import { compterPoints, etalement, pointsCommuns, teteDeLecture, type TraitLocal } from "./logique";
import { JETONS } from "./palette";
import type { Toile } from "./toile";

const calme = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Lecteur {
  private readonly toile: Toile;
  private traits: TraitLocal[] = [];
  private total = 0;
  /** Points montrés, avec la part du point en cours. */
  private vus = 0;
  /** Points par milliseconde. */
  private vitesse = 0;
  private etal = 200;
  private recuA = 0;
  /** Ce qui est peint sur le fond : traits entiers, puis points du trait suivant. */
  private peint = { trait: 0, points: 0 };
  private image = 0;
  private imageA = 0;
  private tete: { trait: TraitLocal; x: number; y: number } | null = null;
  private readonly crayon: HTMLElement | null;

  constructor(toile: Toile, crayon: HTMLElement | null = null) {
    this.toile = toile;
    this.crayon = crayon;
  }

  /** Une nouvelle vue. `toutDeSuite` : la télé vient de s’ouvrir, elle ne rejoue pas ce qui est déjà dessiné. */
  suivre(traits: TraitLocal[], toutDeSuite = false): void {
    const communs = pointsCommuns(this.traits, traits);
    const avant = this.total;
    const recommence = communs < avant;
    this.traits = traits;
    this.total = compterPoints(traits);
    if (toutDeSuite || calme()) {
      this.vus = this.total;
      this.repeindre();
      return;
    }
    if (recommence) {
      this.vus = Math.min(this.vus, communs);
      this.repeindre();
    }
    if (this.total <= this.vus) return;
    const maintenant = performance.now();
    if (this.total > avant || recommence) {
      this.etal = etalement(maintenant - this.recuA, this.etal);
      this.recuA = maintenant;
    }
    this.vitesse = (this.total - this.vus) / this.etal;
    this.lancer();
  }

  /** Redessine tout, du premier trait au dernier, en `dureeMs`. */
  rejouer(traits: TraitLocal[], dureeMs: number): void {
    if (calme()) return this.suivre(traits, true);
    this.traits = traits;
    this.total = compterPoints(traits);
    this.vus = 0;
    this.vitesse = this.total / dureeMs;
    this.repeindre();
    this.lancer();
  }

  /** La taille de la feuille a changé. */
  repeindre(): void {
    this.toile.vider();
    this.peint = { trait: 0, points: 0 };
    this.peindre();
  }

  fermer(): void {
    cancelAnimationFrame(this.image);
    this.image = 0;
  }

  private lancer(): void {
    if (this.image) return;
    this.imageA = performance.now();
    const suite = (t: number) => {
      // Un onglet revenu de loin ne rattrape pas une minute en une image.
      const ecoule = Math.min(100, Math.max(0, t - this.imageA));
      this.imageA = t;
      this.vus = Math.min(this.total, this.vus + this.vitesse * ecoule);
      this.peindre();
      this.guider(this.vus < this.total);
      this.image = this.vus < this.total ? requestAnimationFrame(suite) : 0;
    };
    this.image = requestAnimationFrame(suite);
  }

  private peindre(): void {
    if (this.traits.length === 0) return;
    const tete = teteDeLecture(this.traits, this.vus);
    while (this.peint.trait < tete.trait) {
      const t = this.traits[this.peint.trait]!;
      this.toile.tracer(t, this.peint.points, t.points.length / 2);
      this.toile.terminer(t);
      this.peint = { trait: this.peint.trait + 1, points: 0 };
    }
    const t = this.traits[tete.trait]!;
    if (tete.points > this.peint.points) {
      this.toile.tracer(t, this.peint.points, tete.points);
      this.peint.points = tete.points;
    }
    const n = tete.points;
    if (n === 0) return this.toile.viderPointe();
    const [x, y] = [t.points[2 * n - 2]!, t.points[2 * n - 1]!];
    const [sx, sy] = [t.points[2 * n] ?? x, t.points[2 * n + 1] ?? y];
    this.tete = { trait: t, x: x + (sx - x) * tete.part, y: y + (sy - y) * tete.part };
    this.toile.viser(t, n, this.tete.x, this.tete.y);
  }

  /** La mine sur la tête de lecture, à la couleur du trait ; la gomme retourne le crayon. Fini : la feuille de style le ramène
   *  près de son dessinateur, après un temps où le trait suivant peut le rappeler. */
  private guider(ecrit: boolean): void {
    if (!this.crayon || !this.tete) return;
    const { trait, x, y } = this.tete;
    if (!ecrit) {
      delete this.crayon.dataset.ecrit;
      this.crayon.style.transform = "";
      return;
    }
    this.crayon.dataset.ecrit = trait.couleur === TRAIT_GOMME ? "gomme" : "trait";
    this.crayon.style.transform = `translate(${(100 * x) / TRAIT_GRILLE}%, ${(100 * y) / TRAIT_GRILLE}%)`;
    if (trait.couleur !== TRAIT_GOMME) this.crayon.style.color = `var(${JETONS[trait.couleur] ?? JETONS[0]})`;
  }
}
