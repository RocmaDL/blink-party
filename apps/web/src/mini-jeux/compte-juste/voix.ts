// « Compte juste » : ce que dit la voix off, et quand. Fonction pure, déclarée dans le registre (`voix`) : la page l’appelle à
// chaque nouvelle vue de la télé. Une liste vide : rien de nouveau à dire.
import type { VueTeleCompteJuste } from "@blink/shared";
import type { Replique } from "../../lib/voix-regles";

/** « Plus que quelques secondes ! » : quand le compte à rebours apparaît. */
const FIN_PROCHE_MS = 10_000;

export function voixCompte(vue: unknown, avant: unknown): Replique[] {
  const [v, a] = [vue, avant] as [VueTeleCompteJuste | null, VueTeleCompteJuste | null];
  // Une télé rechargée en pleine partie ne raconte pas ce qui est déjà passé ; une réponse de plus ne se dit pas.
  if (!v || !a || a.etape === v.etape) return [];
  switch (v.etape) {
    case "classement":
      return [{ id: "commun.derniere_manche" }];
    case "montre":
      // Coupe court à tout le reste : le pot s’ouvre moins de deux secondes plus tard. Sauf à la première manche : l’annonce du
      // jeu (« D’abord, un essai pour rire. ») vient de commencer, on la laisse finir.
      return [{ id: "compte.compte", urgente: a.etape !== "intro" }];
    case "saisie":
      return [{ id: "compte.combien", urgente: true }, ...(v.dureeMs > FIN_PROCHE_MS ? [{ id: "commun.temps", dansMs: v.dureeMs - FIN_PROCHE_MS }] : [])];
    case "revelation":
      // Il en faut une dans les deux cas : elle annule « Plus que quelques secondes ! » si le pot s’est fermé plus tôt.
      return [{ id: v.reponses.every((r) => r.valeur !== null) ? "commun.tout_le_monde" : "commun.regarde_tele" }];
    default:
      return [];
  }
}
