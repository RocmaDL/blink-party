// « La roulette à tartes » : ce que dit la voix off, et quand. Fonction pure, déclarée dans le registre (`voix`) : la page
// l’appelle à chaque nouvelle vue de la télé, que la scène soit en 3D ou de secours. Une liste vide : rien de nouveau à dire.
import type { VueTeleRoulette } from "@blink/shared";
import type { Replique } from "../../lib/voix-regles";

/** Le tir part, le projectile vole : la réplique attend qu’il arrive, sinon elle dirait le résultat avant l’image. */
export const IMPACT_MS = 1_300;

type VueJeu = Extract<VueTeleRoulette, { etape: "jeu" }>;

/** « Qui vas-tu viser ? » : à chaque tir de l’essai, puis un tir sur deux. Un même joueur qui rejoue ne l’entend pas deux fois. */
const invite = (v: VueJeu, a: VueJeu): boolean => v.manche.titre === "Essai" || (v.actifId !== a.actifId && v.restants % 2 === 1);

export function voixTartes(vue: unknown, avant: unknown): Replique[] {
  const [v, a] = [vue, avant] as [VueTeleRoulette | null, VueTeleRoulette | null];
  // Une télé rechargée en pleine partie ne raconte pas ce qui est déjà passé.
  if (v?.etape !== "jeu" || !a || (a.etape === "jeu" && a.coup === v.coup)) return [];
  const avantJeu = a.etape === "jeu" ? a : null;
  switch (v.mode) {
    case "charge":
      return v.manche.numero > 1 && avantJeu?.manche.numero !== v.manche.numero ? [{ id: "commun.derniere_manche" }] : [];
    case "choix":
      // Au retour d’un gadget, c’est toujours le même tir.
      return avantJeu && avantJeu.mode !== "gadget" && avantJeu.mode !== "choix" && invite(v, avantJeu) ? [{ id: "tartes.vise" }] : [];
    case "verdict":
      return v.verdict ? [{ id: v.verdict.projectile === "tarte" ? "tartes.tarte" : "tartes.confettis", urgente: true, dansMs: IMPACT_MS }] : [];
    default:
      return [];
  }
}
