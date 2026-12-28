// Horloge injectable : réelle en production, simulée dans les tests (aucun minuteur réel).

export interface Minuteur {
  annuler(): void;
}

export interface Horloge {
  maintenant(): number;
  apres(ms: number, rappel: () => void): Minuteur;
}

export class HorlogeReelle implements Horloge {
  maintenant(): number {
    return Date.now();
  }

  apres(ms: number, rappel: () => void): Minuteur {
    const id = setTimeout(rappel, Math.max(0, ms));
    return { annuler: () => clearTimeout(id) };
  }
}

interface Tache {
  echeance: number;
  ordre: number;
  rappel: () => void;
  annulee: boolean;
}

/** Horloge manuelle : le temps ne passe que lorsqu’on appelle `avancer`. */
export class HorlogeSimulee implements Horloge {
  private heure: number;
  private taches: Tache[] = [];
  private compteur = 0;

  constructor(depart = 1_800_000_000_000) {
    this.heure = depart;
  }

  maintenant(): number {
    return this.heure;
  }

  apres(ms: number, rappel: () => void): Minuteur {
    const tache: Tache = { echeance: this.heure + Math.max(0, ms), ordre: this.compteur++, rappel, annulee: false };
    this.taches.push(tache);
    return { annuler: () => (tache.annulee = true) };
  }

  /** Nombre de minuteurs encore en attente. */
  get enAttente(): number {
    return this.taches.filter((t) => !t.annulee).length;
  }

  /** Échéance du prochain minuteur, ou null s’il n’y en a plus : de quoi sauter les temps morts (outils/equilibre.ts). */
  get prochaine(): number | null {
    let min: number | null = null;
    for (const t of this.taches) if (!t.annulee && (min === null || t.echeance < min)) min = t.echeance;
    return min;
  }

  /** Avance le temps de `ms`, en exécutant dans l’ordre les minuteurs échus (ceux créés en route aussi). */
  avancer(ms: number): void {
    const cible = this.heure + ms;
    for (;;) {
      this.taches = this.taches.filter((t) => !t.annulee);
      let prochaine: Tache | undefined;
      for (const t of this.taches) {
        if (t.echeance <= cible && (!prochaine || t.echeance < prochaine.echeance || (t.echeance === prochaine.echeance && t.ordre < prochaine.ordre))) {
          prochaine = t;
        }
      }
      if (!prochaine) break;
      this.heure = Math.max(this.heure, prochaine.echeance);
      prochaine.annulee = true;
      prochaine.rappel();
    }
    this.heure = cible;
  }
}
