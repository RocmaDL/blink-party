"use client";

// Une musique de fond tant qu’un écran est affiché. Le son coupé par le Capitaine l’arrête ; rétabli, elle repart.

import { useEffect, useSyncExternalStore } from "react";
import { abonnerSon, lireSonCoupe } from "./son";
import { arreterBoucle, demarrerBoucle } from "./sons";

/** `cle` : une clé du manifeste ou un mélange (« a+b »), `null` pour se taire. */
export function useMusique(cle: string | null): void {
  const coupe = useSyncExternalStore(abonnerSon, lireSonCoupe, () => false);
  useEffect(() => {
    if (coupe || cle === null) return;
    demarrerBoucle(cle);
    return () => arreterBoucle(cle);
  }, [coupe, cle]);
}
