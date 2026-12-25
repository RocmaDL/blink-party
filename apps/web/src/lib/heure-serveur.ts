// Heure du jeu, vue du navigateur : celle du serveur, estimée à partir du dernier état. Pendant une pause elle ne bouge
// plus, donc aucun compte à rebours ne descend ; à la reprise, l’état suivant la recale.

export interface EtatHorloge {
  maintenantServeur: number;
  pause?: unknown;
}

export class HeureServeur {
  private decalage = 0;
  private figee: number | null = null;
  private readonly montre: () => number;

  constructor(montre: () => number = () => Date.now()) {
    this.montre = montre;
  }

  caler(etat: EtatHorloge): void {
    this.decalage = etat.maintenantServeur - this.montre();
    this.figee = etat.pause ? etat.maintenantServeur : null;
  }

  lire(): number {
    return this.figee ?? this.montre() + this.decalage;
  }
}

/**
 * Garde un état pour le renvoyer plus tard au plateau : la fonction rendue le donne avec l’heure du jeu au moment de l’appel. Tel
 * quel, il porterait l’heure de sa réception, et Godot, qui se cale dessus, prendrait autant de retard.
 */
export function garderEtat<T extends EtatHorloge>(etat: T): () => T {
  const heure = new HeureServeur(() => performance.now());
  heure.caler(etat);
  return () => ({ ...etat, maintenantServeur: heure.lire() });
}
