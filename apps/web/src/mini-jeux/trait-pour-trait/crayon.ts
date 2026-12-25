// Le crayon du dessinateur : un seul doigt, un trait peint tout de suite, et la file d’envoi derrière.
// Hors de React : rien ne se rend à chaque point.
import { TRAIT_GRILLE, TRAIT_POINTS_MAX, TRAIT_POINTS_PAR_MESSAGE, TRAIT_TRAITS_MAX, encoderPoints, type MessageTrait } from "@blink/shared";
import { Expediteur, type Envoi } from "./expediteur";
import { aGarder, bordDeFeuille, facteurUsure, partUsee, usure, type TraitLocal, type Usure } from "./logique";
import { Toile } from "./toile";

const MAX = TRAIT_GRILLE - 1;
/** Un contact plus large que ça est une paume, pas un doigt (un pouce fait 25 à 45 px). */
const PAUME_PX = 75;

export interface OptionsCrayon {
  /** La zone qui reçoit le doigt. */
  feuille: HTMLElement;
  fond: HTMLCanvasElement;
  pointe: HTMLCanvasElement;
  tour: number;
  /** Le dessin déjà là : retour d’une coupure. */
  traits: TraitLocal[];
  /** Âge du dessin, en millisecondes : il donne des numéros de trait qui montent, même après un rechargement. */
  age: () => number;
  emettre: (message: MessageTrait) => void;
  surChange: (etat: { traits: number; usure: Usure }) => void;
}

interface Doigt {
  pointeur: number;
  cadre: DOMRect;
  x: number;
  y: number;
  /** `null` : le doigt est posé mais hors de la feuille. */
  trait: TraitLocal | null;
}

export class Crayon {
  outil = { couleur: 0, taille: 1 };
  private readonly o: OptionsCrayon;
  private readonly toile: Toile;
  private readonly file: Expediteur;
  private readonly taille: ResizeObserver;
  private doigt: Doigt | null = null;
  private dernierId: number;
  /** Un stylet a servi : la main qui le tient ne dessine plus. */
  private stylet = false;

  constructor(o: OptionsCrayon) {
    this.o = o;
    this.toile = new Toile(o.fond, o.pointe);
    this.file = new Expediteur((e) => o.emettre(this.message(e)), {
      portion: TRAIT_POINTS_PAR_MESSAGE,
      horloge: {
        maintenant: () => performance.now(),
        apres: (ms, action) => {
          const id = window.setTimeout(action, ms);
          return () => window.clearTimeout(id);
        },
      },
    });
    this.file.reprendre(o.traits);
    this.dernierId = o.traits.reduce((m, t) => Math.max(m, t.id), 0);
    this.taille = new ResizeObserver(() => {
      if (this.toile.dimensionner()) this.toile.tout(this.file.traits);
    });
    this.taille.observe(o.feuille);
    o.feuille.addEventListener("pointerdown", this.poser);
    o.feuille.addEventListener("pointermove", this.bouger);
    o.feuille.addEventListener("pointerup", this.lever);
    o.feuille.addEventListener("pointercancel", this.lever);
    o.feuille.addEventListener("lostpointercapture", this.lever);
    document.addEventListener("visibilitychange", this.cacher);
    this.dire();
  }

  annuler(): void {
    if (this.doigt?.trait) return;
    if (this.file.annuler()) this.toile.tout(this.file.traits);
    this.dire();
  }

  effacer(): void {
    if (this.doigt?.trait) return;
    this.file.effacer();
    this.toile.vider();
    this.dire();
  }

  /** Une vue du serveur : ce qui s’est perdu repart. Le dessin affiché, lui, ne bouge pas. */
  reconcilier(traits: readonly TraitLocal[]): void {
    this.file.reconcilier(traits.map((t) => ({ id: t.id, points: t.points.length / 2 })));
  }

  fermer(): void {
    const f = this.o.feuille;
    this.finirTrait();
    this.file.fermer();
    this.taille.disconnect();
    f.removeEventListener("pointerdown", this.poser);
    f.removeEventListener("pointermove", this.bouger);
    f.removeEventListener("pointerup", this.lever);
    f.removeEventListener("pointercancel", this.lever);
    f.removeEventListener("lostpointercapture", this.lever);
    document.removeEventListener("visibilitychange", this.cacher);
  }

  // ---------- Le doigt ----------

  private poser = (e: PointerEvent): void => {
    if (e.pointerType === "pen") this.stylet = true;
    else if (e.pointerType === "touch" && (this.stylet || Math.max(e.width, e.height) > PAUME_PX)) return;
    if (this.doigt || e.button !== 0) return;
    e.preventDefault();
    this.o.feuille.setPointerCapture(e.pointerId);
    const cadre = this.o.feuille.getBoundingClientRect();
    this.doigt = { pointeur: e.pointerId, cadre, trait: null, x: 0, y: 0 };
    const [x, y] = this.lire(e, cadre);
    Object.assign(this.doigt, { x, y });
    this.commencerTrait(x, y);
  };

  private bouger = (e: PointerEvent): void => {
    const d = this.doigt;
    if (!d || e.pointerId !== d.pointeur) return;
    const fins = e.getCoalescedEvents?.() ?? [];
    for (const f of fins.length ? fins : [e]) this.avancer(d, ...this.lire(f, d.cadre));
    if (d.trait) this.toile.viser(d.trait, d.trait.points.length / 2, d.x, d.y);
  };

  private lever = (e: PointerEvent): void => {
    const d = this.doigt;
    if (!d || e.pointerId !== d.pointeur) return;
    if (d.trait) this.ajouter(d.trait, d.x, d.y, true);
    this.finirTrait();
    this.doigt = null;
  };

  /** Un appel arrive, l’écran se verrouille : le trait s’arrête là où il est, et part. */
  private cacher = (): void => {
    if (!document.hidden) return;
    this.finirTrait();
    this.doigt = null;
  };

  private lire(e: PointerEvent, cadre: DOMRect): [number, number] {
    return [((e.clientX - cadre.left) / cadre.width) * TRAIT_GRILLE, ((e.clientY - cadre.top) / cadre.height) * TRAIT_GRILLE];
  }

  private avancer(d: Doigt, x: number, y: number): void {
    const dedans = x >= 0 && y >= 0 && x <= MAX && y <= MAX;
    if (d.trait && dedans) this.ajouter(d.trait, x, y);
    else if (d.trait) {
      // Sorti de la feuille : le trait s’arrête au bord, au lieu de le longer.
      this.ajouter(d.trait, ...bordDeFeuille(d.x, d.y, x, y, MAX), true);
      this.finirTrait();
    } else if (dedans) {
      this.commencerTrait(...bordDeFeuille(x, y, d.x, d.y, MAX));
      if (d.trait) this.ajouter(d.trait, x, y);
    }
    d.x = x;
    d.y = y;
  }

  // ---------- Le trait ----------

  private get part(): number {
    return partUsee(this.file.traits, TRAIT_POINTS_MAX, TRAIT_TRAITS_MAX);
  }

  private commencerTrait(x: number, y: number): void {
    if (!this.doigt) return;
    if (usure(this.part) === "use") return this.dire();
    this.dernierId = Math.max(this.dernierId + 1, Math.floor(this.o.age() / 200));
    const trait: TraitLocal = { id: this.dernierId, ...this.outil, points: [Math.round(x), Math.round(y)] };
    this.file.traits.push(trait);
    this.doigt.trait = trait;
    this.toile.tracer(trait, 0, 1);
    this.file.signaler();
    this.dire();
  }

  private ajouter(t: TraitLocal, x: number, y: number, dernier = false): void {
    const [px, py] = [Math.min(MAX, Math.max(0, Math.round(x))), Math.min(MAX, Math.max(0, Math.round(y)))];
    const n = t.points.length / 2;
    if (px === t.points[2 * n - 2] && py === t.points[2 * n - 1]) return;
    const part = this.part;
    if (!dernier && !aGarder(t.points, px, py, facteurUsure(part))) return;
    t.points.push(px, py);
    this.toile.tracer(t, n, n + 1);
    this.file.signaler();
    const apres = usure(this.part);
    if (apres === usure(part)) return;
    if (apres === "use") this.finirTrait();
    this.dire();
  }

  private finirTrait(): void {
    const trait = this.doigt?.trait;
    this.toile.viderPointe();
    if (!this.doigt || !trait) return;
    this.toile.terminer(trait);
    this.doigt.trait = null;
    this.file.signaler();
  }

  private dire(): void {
    this.o.surChange({ traits: this.file.traits.length, usure: usure(this.part) });
  }

  private message(e: Envoi): MessageTrait {
    const { tour } = this.o;
    return "trait" in e ? { tour, trait: { ...e.trait, points: encoderPoints(e.trait.points) } } : { tour, ...e };
  }
}
