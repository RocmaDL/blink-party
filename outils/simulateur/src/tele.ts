// Une fausse télé : elle dit au serveur ce qu’une vraie télé lui dit, sans rien afficher.
import type { EtatPublic, Evenement } from "@blink/shared";
import type { Liaison } from "./telephone.js";

/**
 * `absente` : aucune télé. `sans-plateau` : une télé sans plateau 3D, le serveur suit les durées prévues.
 * `rapide` : une télé qui finit chaque animation en 1,5 s. `muette` : une télé qui ne dit jamais « fini » (délais de secours).
 */
export const MODES_TELE = ["absente", "sans-plateau", "rapide", "muette"] as const;
export type ModeTele = (typeof MODES_TELE)[number];

const ANIMATION_RAPIDE_MS = 1500;

export class FausseTele {
  private film: string | null = null;

  constructor(
    private readonly liaison: Liaison,
    private readonly mode: Exclude<ModeTele, "absente">,
  ) {}

  /** À appeler une fois connectée. */
  arriver(): void {
    if (this.mode === "sans-plateau") this.liaison.envoyer("tele:plateau", { present: false });
  }

  /** Le film de présentation est lu jusqu’au bout, un peu avant la fin de secours du serveur. */
  recevoirEtat(etat: EtatPublic): void {
    const film = etat.presentation;
    if ((film?.cle ?? null) === this.film) return;
    this.film = film?.cle ?? null;
    if (!film || this.mode === "muette") return;
    this.liaison.apres(Math.max(0, film.finA - this.liaison.maintenant()) * 0.85, () => {
      if (this.film === film.cle) this.liaison.envoyer("tele:presentation", { id: film.id, etat: "finie" });
    });
  }

  recevoirEvenements(lot: readonly Evenement[]): void {
    if (this.mode !== "rapide") return;
    this.liaison.apres(ANIMATION_RAPIDE_MS, () => this.liaison.envoyer("tele:fini", { ids: lot.map((e) => e.id) }));
  }
}
