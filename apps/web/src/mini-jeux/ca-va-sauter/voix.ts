// Ce que dit la voix off pendant « Ça va sauter » : une fonction pure, appelée à chaque vue de la télé (registre, champ `voix`).
// Les textes sont dans outils/voix/repliques.json. Aucun import à l’exécution hors de logique.ts.

import type { VueTeleCaVaSauter } from "@blink/shared";
import type { Replique } from "../../lib/voix-regles";
import { FIGE_MS, PALIERS, palierDe, type Palier } from "./logique.ts";

/**
 * Ce qui se dit en entrant dans un palier. Au calme, rien : c’est ce qui fait peur ensuite. « Ça chauffe » et « Alerte
 * nucléaire » alternent d’une bombe à l’autre, pour ne pas lasser ; à l’essai, on entend les deux.
 */
const paliersDits = (alerte: boolean, essai: boolean): Record<Palier, Replique | null> => ({
  calme: null,
  inquiet: alerte && !essai ? null : { id: "sauter.chaud" },
  alerte: alerte ? { id: "sauter.critique" } : null,
  panique: { id: "sauter.panique", urgente: true },
});
/** Le combo qui fait dire « Vite, vite, vite ! ». */
const COMBO_DIT = 3;
/** « Éliminé ! » vient quand le grondement retombe et que la victime se voit. */
const ELIMINE_MS = 2300;

const lire = (vue: unknown): VueTeleCaVaSauter | null => (typeof vue === "object" && vue !== null && "etape" in vue ? (vue as VueTeleCaVaSauter) : null);

export function voixSauter(vue: unknown, avant: unknown): Replique[] {
  const [v, a] = [lire(vue), lire(avant)];
  // Première vue reçue, ou télé rechargée en pleine partie : on ne commente pas ce que l’on n’a pas vu venir.
  if (!v || !a) return [];
  if (v.etape === "resultats") return a.etape !== "resultats" && v.issue.gagnant ? [{ id: "sauter.gagne", dansMs: 700 }] : [];
  if (v.etape !== "jeu") return [];
  const jeuAvant = a.etape === "jeu" ? a : null;

  if (v.mode === "boum") {
    if (jeuAvant?.mode === "boum") return [];
    // La voix se tait avec le reste pendant l’image figée, puis part avec l’explosion.
    const boum: Replique = { id: "sauter.boum", dansMs: FIGE_MS, urgente: true };
    return v.entrainement ? [boum] : [boum, { id: "sauter.elimine", dansMs: ELIMINE_MS }];
  }
  if (v.mode === "depart") return v.duel && !(jeuAvant?.mode === "depart" && jeuAvant.duel) ? [{ id: "sauter.duel", dansMs: 250 }] : [];

  if (!jeuAvant || jeuAvant.mode !== "tour") return [];
  // La tension va et vient : seul un nouveau sommet de la bombe en cours se commente.
  const palier = palierDe(v.sommet);
  const monte = PALIERS.indexOf(palier) > PALIERS.indexOf(palierDe(jeuAvant.sommet));
  const alerte = v.joueurs.filter((j) => j.place !== null).length % 2 === 0;
  const dit = monte ? paliersDits(alerte, v.entrainement)[palier] : null;
  if (dit) return [dit];
  return v.combo >= COMBO_DIT && jeuAvant.combo < COMBO_DIT && palierDe(v.tension) !== "panique" ? [{ id: "sauter.vite" }] : [];
}
