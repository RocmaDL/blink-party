// « Tout pour ma pomme » : ce que dit la voix off, et quand. Fonction pure, déclarée dans le registre (`voix`) : la page l’appelle
// à chaque nouvelle vue de la télé, que la scène soit en 3D ou de secours. Une liste vide : rien de nouveau à dire.
import type { VueTelePomme } from "@blink/shared";
import type { Replique } from "../../lib/voix-regles";

/** « Plus que quelques secondes ! » : quand le compte à rebours apparaît. */
const FIN_PROCHE_MS = 10_000;

const DIT = { partage: "pomme.partage", rafle: "pomme.seul", voleurs: "pomme.plusieurs", personne: null } as const;

export function voixPomme(vue: unknown, avant: unknown): Replique[] {
  const [v, a] = [vue, avant] as [VueTelePomme | null, VueTelePomme | null];
  // Une télé rechargée en pleine partie ne raconte pas ce qui est déjà passé.
  if (v?.etape !== "jeu" || !a || (a.etape === "jeu" && a.coup === v.coup)) return [];
  switch (v.mode) {
    case "annonce":
      return [{ id: v.manche.derniere && !v.entrainement ? "commun.derniere_manche" : "pomme.coffre" }];
    case "choix":
      return [{ id: "commun.temps", dansMs: v.dureeMs - FIN_PROCHE_MS }];
    case "revelation":
      return [{ id: "pomme.revelation", urgente: true }];
    case "bilan": {
      // Personne n’a rien choisi, ou tout le monde a raflé : aucune réplique ne dit ça.
      const id = v.verdict?.mains.some((x) => x.aChoisi) ? DIT[v.verdict.issue] : null;
      return id ? [{ id }] : [];
    }
  }
}
