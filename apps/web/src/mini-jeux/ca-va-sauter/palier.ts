"use client";

// Le palier de la tension, tenu d’une vue à l’autre : il monte tout de suite et redescend plus tard (logique.ts).

import { useState } from "react";
import { palierDe, type Palier } from "./logique";

/** `gele` : la bombe vient de sauter, l’écran garde la tête qu’il avait. Une autre bombe (`bombe` change) repart de rien. */
export function usePalier(tension: number, bombe: string | number, gele = false): Palier {
  const [vu, setVu] = useState<{ bombe: string | number; palier: Palier }>({ bombe, palier: palierDe(tension) });
  if (gele) return vu.palier;
  const palier = palierDe(tension, vu.bombe === bombe ? vu.palier : "calme");
  // Mise à jour pendant le rendu (motif React « état dérivé d’une prop »), sans effet.
  if (palier !== vu.palier || bombe !== vu.bombe) setVu({ bombe, palier });
  return palier;
}
