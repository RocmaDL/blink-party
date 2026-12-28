// « Trait pour trait » : ce que dit la voix off, et quand. Fonction pure, déclarée dans le registre (`voix`) : la page l’appelle à
// chaque nouvelle vue de la télé. Une liste vide : rien de nouveau à dire.
import type { VueTeleTrait } from "@blink/shared";
import type { Replique } from "../../lib/voix-regles";

/** « Plus que quelques secondes ! » : quand le compte à rebours apparaît. */
const FIN_PROCHE_MS = 10_000;

export function voixTrait(vue: unknown, avant: unknown): Replique[] {
  const [v, a] = [vue, avant] as [VueTeleTrait | null, VueTeleTrait | null];
  // Une télé rechargée en pleine partie ne raconte pas ce qui est déjà passé ; un trait ou une lettre de plus ne se disent pas.
  if (v?.etape !== "jeu" || !a) return [];
  if (a.etape === "jeu" && a.tour === v.tour && a.mode === v.mode) return [];
  switch (v.mode) {
    case "choix":
      // Le tout premier choix suit une annonce (« D’abord, un essai pour rire. ») : il attend son tour au lieu de la couper.
      return [{ id: "trait.choisis", urgente: a.etape === "jeu" }];
    case "dessin":
      return v.dureeMs > FIN_PROCHE_MS ? [{ id: "commun.temps", dansMs: v.dureeMs - FIN_PROCHE_MS }] : [];
    case "revelation":
      // Il en faut une dans les deux cas : elle annule « Plus que quelques secondes ! » si tout le monde a trouvé avant.
      return [{ id: v.joueurs.some((j) => j.trouve !== null) ? "trait.trouve" : "commun.regarde_tele", urgente: true }];
    default:
      return [];
  }
}
