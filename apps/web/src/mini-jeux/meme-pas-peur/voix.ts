// « Mème pas peur » : ce que dit la voix off, et quand. Fonction pure, déclarée dans le registre (`voix`) : la page l’appelle à
// chaque nouvelle vue de la télé. Une liste vide : rien de nouveau à dire.
import type { VueTeleMemePasPeur } from "@blink/shared";
import type { Replique } from "../../lib/voix-regles";

/** « Plus que quelques secondes ! » : quand le compte à rebours apparaît. */
const FIN_PROCHE_MS = 10_000;
const finProche = (dureeMs: number): Replique[] => (dureeMs > FIN_PROCHE_MS ? [{ id: "commun.temps", dansMs: dureeMs - FIN_PROCHE_MS }] : []);

/** Ce qui distingue deux moments : une réponse de plus n’en fait pas un nouveau. */
const moment = (v: VueTeleMemePasPeur): string => ("manche" in v ? `${v.etape}/${v.manche.numero}${v.etape === "passage" ? `/${v.passage}/${v.mode}` : ""}` : v.etape);

export function voixMeme(vue: unknown, avant: unknown): Replique[] {
  const [v, a] = [vue, avant] as [VueTeleMemePasPeur | null, VueTeleMemePasPeur | null];
  // Une télé rechargée en pleine partie ne raconte pas ce qui est déjà passé.
  if (!v || !a || moment(v) === moment(a)) return [];
  switch (v.etape) {
    case "ecriture": {
      const derniere = v.manche.manches > 1 && v.manche.numero === v.manche.manches;
      return [...(derniere ? [{ id: "commun.derniere_manche" }] : []), { id: "meme.ecris" }, ...finProche(v.dureeMs)];
    }
    case "passage":
      // Le premier mème : tout le monde lève les yeux. Le dernier à écrire n’a pas eu le temps d’être compté à l’écran.
      if (v.mode === "lecture" && a.etape === "ecriture") return [{ id: a.joueurs.filter((j) => j.pret).length >= a.attendus - 1 ? "commun.tout_le_monde" : "commun.regarde_tele" }];
      // La question ne se pose qu’une fois par manche : huit fois de suite, elle lasserait.
      return v.mode === "vote" && v.passage === 0 ? [{ id: "meme.vote" }] : [];
    case "coeur":
      return [{ id: "meme.coeur", urgente: true }, ...finProche(v.dureeMs)];
    case "auteurs":
      return [{ id: "commun.regarde_tele" }];
    default:
      return [];
  }
}
