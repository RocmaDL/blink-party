// La feuille peinte : deux canvas superposés. Le `fond` garde la partie lissée, jamais repeinte ; la `pointe`, vidée à
// chaque image, relie la fin lissée au doigt (téléphone) ou à la tête de lecture (télé).
// La même peinture des deux côtés : ce que voit le dessinateur est ce que voit la salle.
import { TRAIT_GRILLE, TRAIT_TAILLES } from "@blink/shared";
import { finLissee, morceau, type TraitLocal } from "./logique";
import { JETONS } from "./palette";

export class Toile {
  private readonly fond: HTMLCanvasElement;
  private readonly pointe: HTMLCanvasElement;
  private encres: string[] = [];

  constructor(fond: HTMLCanvasElement, pointe: HTMLCanvasElement) {
    this.fond = fond;
    this.pointe = pointe;
  }

  /** Cale les canvas sur les vrais pixels de l’écran (mise à l’échelle de la télé comprise), ou sur `pixels` pour une feuille hors
   *  de la page. Vrai : tout est à repeindre. */
  dimensionner(pixels?: number): boolean {
    const cote = pixels ?? Math.round(this.fond.getBoundingClientRect().width * Math.min(3, window.devicePixelRatio || 1));
    const style = getComputedStyle(this.fond.isConnected ? this.fond : document.documentElement);
    this.encres = JETONS.map((j) => style.getPropertyValue(j).trim());
    if (cote === 0 || cote === this.fond.width) return false;
    for (const c of [this.fond, this.pointe]) {
      c.width = cote;
      c.height = cote;
      c.getContext("2d")?.setTransform(cote / TRAIT_GRILLE, 0, 0, cote / TRAIT_GRILLE, 0, 0);
    }
    return true;
  }

  vider(): void {
    this.fond.getContext("2d")?.clearRect(0, 0, TRAIT_GRILLE, TRAIT_GRILLE);
    this.viderPointe();
  }

  viderPointe(): void {
    this.pointe.getContext("2d")?.clearRect(0, 0, TRAIT_GRILLE, TRAIT_GRILLE);
  }

  /** Peint le trait du point `de` au point `jusqua` (en nombre de points), sans sa pointe. */
  tracer(t: TraitLocal, de: number, jusqua: number): void {
    const c = this.encrer(this.fond, t);
    if (!c || jusqua < 1) return;
    if (de === 0) {
      c.beginPath();
      c.arc(t.points[0]!, t.points[1]!, c.lineWidth / 2, 0, 2 * Math.PI);
      c.fill();
    }
    if (jusqua < 3) return;
    c.beginPath();
    for (let j = Math.max(1, de - 1); j <= jusqua - 2; j++) {
      const [x0, y0, cx, cy, x1, y1] = morceau(t.points, j);
      c.moveTo(x0, y0);
      c.quadraticCurveTo(cx, cy, x1, y1);
    }
    c.stroke();
  }

  /** Le doigt est levé : la pointe rejoint la partie lissée. */
  terminer(t: TraitLocal): void {
    const n = t.points.length / 2;
    const c = this.encrer(this.fond, t);
    if (c && n > 1) this.ligne(c, [finLissee(t.points, n), [t.points[2 * n - 2]!, t.points[2 * n - 1]!]]);
  }

  /** Depuis la partie lissée des `n` premiers points, tout droit jusqu’à (x, y). */
  viser(t: TraitLocal, n: number, x: number, y: number): void {
    this.viderPointe();
    const c = this.encrer(this.pointe, t);
    if (c && n > 0) this.ligne(c, [finLissee(t.points, n), [t.points[2 * n - 2]!, t.points[2 * n - 1]!], [x, y]]);
  }

  tout(traits: readonly TraitLocal[]): void {
    this.vider();
    for (const t of traits) {
      this.tracer(t, 0, t.points.length / 2);
      this.terminer(t);
    }
  }

  private encrer(canvas: HTMLCanvasElement, t: TraitLocal): CanvasRenderingContext2D | null {
    const c = canvas.getContext("2d");
    if (!c) return null;
    c.strokeStyle = c.fillStyle = this.encres[t.couleur] ?? this.encres[0]!;
    c.lineWidth = TRAIT_TAILLES[t.taille] ?? TRAIT_TAILLES[0];
    c.lineCap = c.lineJoin = "round";
    return c;
  }

  private ligne(c: CanvasRenderingContext2D, points: [number, number][]): void {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
}
