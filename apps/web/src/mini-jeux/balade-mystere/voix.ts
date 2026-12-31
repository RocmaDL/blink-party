// « Balade ministère » : ce que dit la voix off, et quand. Fonction pure, déclarée dans le registre (`voix`) : la page l’appelle à
// chaque nouvelle vue de la télé. Une liste vide ne change rien ; une liste pleine remplace ce qui attendait encore.
import type { VueTeleBaladeMystere } from "@blink/shared";
import type { Replique } from "../../lib/voix-regles";

/** « Plus que quelques secondes ! » : quand le compte à rebours passe au rouge. */
const FIN_PROCHE_MS = 10_000;

export function voixBalade(vue: unknown, avant: unknown): Replique[] {
  const [v, a] = [vue, avant] as [VueTeleBaladeMystere | null, VueTeleBaladeMystere | null];
  // Une télé rechargée en pleine partie ne raconte pas ce qui est déjà passé ; une épingle de plus n’est pas un nouveau moment.
  if (v?.etape !== "jeu" || !a || (a.etape === "jeu" && a.manche === v.manche && a.mode === v.mode)) return [];
  if (v.mode === "revelation") return [{ id: "balade.revelation", urgente: true }];
  return [
    ...(v.derniere ? [{ id: "commun.derniere_manche" }] : []),
    { id: "balade.ou", dansMs: v.chargementMs },
    ...(v.devinetteMs > FIN_PROCHE_MS ? [{ id: "commun.temps", dansMs: v.chargementMs + v.devinetteMs - FIN_PROCHE_MS }] : []),
  ];
}
