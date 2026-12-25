// Dernières erreurs du serveur, gardées en mémoire pour que l’outil de secours les montre et les joigne aux bugs notés.
// Le moteur et la salle les écrivent déjà avec console.error : on les lit au passage, sans rien changer au journal.
import { inspect } from "node:util";

const GARDEES = 30;
const LONGUEUR_MAX = 700;

export interface ErreurVue {
  a: number;
  texte: string;
}

export class CaptureErreurs {
  readonly dernieres: ErreurVue[] = [];
  private readonly origine = console.error;

  constructor() {
    console.error = (...args: unknown[]) => {
      this.origine.apply(console, args);
      const texte = args.map((x) => (typeof x === "string" ? x : x instanceof Error ? (x.stack ?? x.message) : inspect(x, { depth: 2 }))).join(" ");
      this.dernieres.push({ a: Date.now(), texte: texte.slice(0, LONGUEUR_MAX) });
      if (this.dernieres.length > GARDEES) this.dernieres.shift();
    };
  }

  arreter(): void {
    console.error = this.origine;
  }
}
