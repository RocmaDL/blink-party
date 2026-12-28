// Générateur aléatoire à graine (mulberry32). Son état est un simple entier : il se sérialise
// dans les instantanés, ce qui rend la reprise après redémarrage reproductible.

export class Alea {
  constructor(private etat: number) {
    this.etat = etat | 0;
  }

  /** État courant (à sauvegarder). */
  lireEtat(): number {
    return this.etat;
  }

  /** Repart d’un état sauvegardé : les mêmes tirages ressortent. */
  poserEtat(etat: number): void {
    this.etat = etat | 0;
  }

  /** Nombre réel dans [0, 1[. */
  suivant(): number {
    this.etat = (this.etat + 0x6d2b79f5) | 0;
    let t = Math.imul(this.etat ^ (this.etat >>> 15), 1 | this.etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Entier dans [min, max] inclus. */
  entier(min: number, max: number): number {
    return min + Math.floor(this.suivant() * (max - min + 1));
  }

  /** Un élément au hasard (le tableau ne doit pas être vide). */
  choisir<T>(liste: readonly T[]): T {
    if (liste.length === 0) throw new Error("Tirage dans une liste vide.");
    return liste[Math.floor(this.suivant() * liste.length)] as T;
  }

  /** Copie mélangée (Fisher-Yates). */
  melanger<T>(liste: readonly T[]): T[] {
    const copie = [...liste];
    for (let i = copie.length - 1; i > 0; i--) {
      const j = Math.floor(this.suivant() * (i + 1));
      [copie[i], copie[j]] = [copie[j] as T, copie[i] as T];
    }
    return copie;
  }

  /** Tirage pondéré : renvoie l’élément choisi selon le poids donné par `poids`. */
  pondere<T>(liste: readonly T[], poids: (element: T) => number): T {
    const total = liste.reduce((somme, e) => somme + Math.max(0, poids(e)), 0);
    if (total <= 0) return this.choisir(liste);
    let seuil = this.suivant() * total;
    for (const e of liste) {
      seuil -= Math.max(0, poids(e));
      if (seuil < 0) return e;
    }
    return liste[liste.length - 1] as T;
  }
}

/** Graine entière de 32 bits tirée du hasard système (une fois par partie). */
export function graineAleatoire(): number {
  return Math.floor(Math.random() * 4294967296) | 0;
}

/** Dérive une graine stable à partir d’une graine et d’un sel (ex. numéro de mini-jeu). */
export function deriverGraine(graine: number, sel: number): number {
  let h = (graine ^ Math.imul(sel + 1, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) | 0;
}
