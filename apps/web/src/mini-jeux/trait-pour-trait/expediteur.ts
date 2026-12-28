// La file d’envoi du dessinateur : des portions de trait, dans l’ordre, sans jamais dépasser le débit du contrat.
// Le dessin local fait foi ; le serveur le rattrape. Pur : l’heure et les minuteries viennent de l’appelant.
// Tests : ../trait-pour-trait.test.ts. Aucun import à l’exécution : Node lit ce fichier tel quel.

import type { TraitLocal } from "./logique";

export type Envoi =
  | { trait: { id: number; couleur: number; taille: number; depuis: number; points: number[] } }
  | { annuler: number }
  | { effacer: number };

export interface Horloge {
  maintenant: () => number;
  /** Lance `action` après `ms` ; rend de quoi l’annuler. */
  apres: (ms: number, action: () => void) => () => void;
}

export interface OptionsExpediteur {
  horloge: Horloge;
  /** Points au plus dans un message. */
  portion: number;
  /** Écart entre deux messages. 170 ms : six par seconde au plus. */
  intervalleMs?: number;
}

export class Expediteur {
  /** Ce qui est sur la feuille du téléphone. */
  readonly traits: TraitLocal[] = [];
  /** Points déjà partis, par trait. */
  private envoyes = new Map<number, number>();
  private retraits: Envoi[] = [];
  private dernierA = -Infinity;
  private annulerMinuterie: (() => void) | null = null;
  private readonly emettre: (envoi: Envoi) => void;
  private readonly o: Required<OptionsExpediteur>;

  constructor(emettre: (envoi: Envoi) => void, options: OptionsExpediteur) {
    this.emettre = emettre;
    this.o = { intervalleMs: 170, ...options };
  }

  /** Le dessin gardé par le serveur, au retour d’une coupure ou d’un rechargement : rien à renvoyer. */
  reprendre(traits: readonly TraitLocal[]): void {
    this.traits.splice(0, this.traits.length, ...traits);
    this.envoyes = new Map(traits.map((t) => [t.id, t.points.length / 2]));
  }

  /** Des points attendent : ils partent tout de suite si le débit le permet, sinon au premier moment possible. */
  signaler(): void {
    if (this.annulerMinuterie) return;
    const attente = this.dernierA + this.o.intervalleMs - this.o.horloge.maintenant();
    if (attente > 0) {
      this.annulerMinuterie = this.o.horloge.apres(attente, () => {
        this.annulerMinuterie = null;
        this.signaler();
      });
      return;
    }
    if (this.partir()) this.signaler();
  }

  /** Retire le dernier trait. Jamais parti : le serveur n’a rien à en savoir. */
  annuler(): TraitLocal | null {
    const trait = this.traits.pop();
    if (!trait) return null;
    if (this.envoyes.delete(trait.id)) this.retraits.push({ annuler: trait.id });
    this.signaler();
    return trait;
  }

  effacer(): void {
    const partis = this.traits.filter((t) => this.envoyes.has(t.id));
    const dernier = partis[partis.length - 1];
    this.traits.length = 0;
    this.envoyes.clear();
    if (dernier) this.retraits = [{ effacer: dernier.id }];
    this.signaler();
  }

  /**
   * Compare avec le dessin que le serveur a gardé : tout ce qui lui manque repart, même ce qui est peut-être encore en route.
   * Rien ne dit si un envoi récent est perdu (Wi-Fi coupé, rafale ignorée) ; reçu deux fois, il est sans effet.
   */
  reconcilier(serveur: readonly { id: number; points: number }[]): void {
    const gardes = new Map(serveur.map((t) => [t.id, t.points]));
    for (const t of this.traits) {
      const partis = this.envoyes.get(t.id);
      if (partis !== undefined) this.envoyes.set(t.id, Math.min(partis, gardes.get(t.id) ?? 0));
      gardes.delete(t.id);
    }
    // Il reste ce que le serveur montre encore et que le dessinateur a retiré, sauf les retraits déjà dans la file.
    const prevu = (id: number) => this.retraits.some((x) => ("annuler" in x ? x.annuler === id : "effacer" in x && id <= x.effacer));
    const enTrop = [...gardes.keys()].filter((id) => !prevu(id));
    const dernier = Math.max(...enTrop);
    if (enTrop.length > 1 && !this.traits.some((t) => t.id < dernier)) this.retraits.push({ effacer: dernier });
    else this.retraits.push(...enTrop.map((id) => ({ annuler: id })));
    this.signaler();
  }

  /** L’écran se ferme : le dernier morceau part sans attendre, puis plus rien. */
  fermer(): void {
    this.partir();
    this.annulerMinuterie?.();
    this.annulerMinuterie = null;
  }

  /** Envoie un message s’il y en a un. Les retraits d’abord : les traits suivants portent un numéro plus grand. */
  private partir(): boolean {
    const maintenant = this.o.horloge.maintenant();
    const retrait = this.retraits.shift();
    if (retrait) {
      this.dernierA = maintenant;
      this.emettre(retrait);
      return true;
    }
    for (const t of this.traits) {
      const depuis = this.envoyes.get(t.id) ?? 0;
      const total = t.points.length / 2;
      if (depuis >= total) continue;
      const jusqua = Math.min(total, depuis + this.o.portion);
      this.envoyes.set(t.id, jusqua);
      this.dernierA = maintenant;
      this.emettre({ trait: { id: t.id, couleur: t.couleur, taille: t.taille, depuis, points: t.points.slice(2 * depuis, 2 * jusqua) } });
      return true;
    }
    return false;
  }
}
