// Horloge d’une partie : celle du serveur, que la pause de secours arrête puis relance (moteur/secours.ts).
// En pause, l’heure du jeu est figée et chaque minuteur garde le temps qu’il lui restait ; à la reprise, tout repart de là.
// Les échéances absolues du moteur et des mini-jeux (`phaseFinA`, `finJeuA`…) restent donc justes, sans rien recalculer.
import type { Horloge, Minuteur } from "./horloge.js";

class Tache implements Minuteur {
  /** Minuteur réel, absent pendant la pause. */
  reel: Minuteur | null = null;

  constructor(
    private readonly horloge: HorlogePartie,
    /** Heure du jeu où le rappel part. */
    readonly echeance: number,
    readonly rappel: () => void,
  ) {}

  annuler(): void {
    this.horloge.retirer(this);
  }
}

export class HorlogePartie implements Horloge {
  /** Durée des pauses terminées : l’heure du jeu retarde d’autant sur l’heure réelle. */
  private pausesMs = 0;
  /** Heure du jeu au moment de la pause en cours, ou null. */
  private figeeA: number | null = null;
  private readonly taches = new Set<Tache>();

  constructor(private readonly base: Horloge) {}

  /** Heure du jeu. */
  maintenant(): number {
    return this.figeeA ?? this.base.maintenant() - this.pausesMs;
  }

  /** Heure réelle (celle de la montre) : pour dater ce qui se lit après coup, jamais pour une règle. */
  reelle(): number {
    return this.base.maintenant();
  }

  /** Retard de l’heure du jeu sur la montre, une fois les pauses finies. */
  get retardMs(): number {
    return this.pausesMs;
  }

  get enPause(): boolean {
    return this.figeeA !== null;
  }

  apres(ms: number, rappel: () => void): Minuteur {
    const tache = new Tache(this, this.maintenant() + Math.max(0, ms), rappel);
    this.taches.add(tache);
    if (!this.enPause) this.armer(tache);
    return tache;
  }

  suspendre(): void {
    if (this.enPause) return;
    this.figeeA = this.maintenant();
    for (const t of this.taches) {
      t.reel?.annuler();
      t.reel = null;
    }
  }

  relancer(): void {
    if (this.figeeA === null) return;
    this.pausesMs = this.base.maintenant() - this.figeeA;
    this.figeeA = null;
    for (const t of this.taches) this.armer(t);
  }

  retirer(t: Minuteur): void {
    if (!(t instanceof Tache) || !this.taches.delete(t)) return;
    t.reel?.annuler();
    t.reel = null;
  }

  /** Échéance (heure du jeu) d’un minuteur encore en attente, null s’il est parti ou annulé. */
  echeanceDe(t: Minuteur): number | null {
    return t instanceof Tache && this.taches.has(t) ? t.echeance : null;
  }

  /** Fait partir tout de suite un minuteur en attente. Faux s’il n’attendait plus. */
  declencher(t: Minuteur): boolean {
    if (!(t instanceof Tache) || !this.taches.has(t)) return false;
    this.retirer(t);
    t.rappel();
    return true;
  }

  private armer(t: Tache): void {
    t.reel = this.base.apres(Math.max(0, t.echeance - this.maintenant()), () => {
      this.taches.delete(t);
      t.reel = null;
      t.rappel();
    });
  }
}
