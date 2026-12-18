"use client";

import { useEffect, useState } from "react";

/** Secondes restantes avant `finA` (horloge serveur), rafraîchies chaque 250 ms. null si pas de minuteur. */
export function useCompteARebours(finA: number | null, maintenant: () => number): number | null {
  const [s, setS] = useState<number | null>(null);
  useEffect(() => {
    if (finA === null) return;
    const calcul = () => setS(Math.max(0, Math.ceil((finA - maintenant()) / 1000)));
    const premier = setTimeout(calcul, 0);
    const id = setInterval(calcul, 250);
    return () => {
      clearTimeout(premier);
      clearInterval(id);
    };
  }, [finA, maintenant]);
  return finA === null ? null : s;
}

/** Part restante (1 → 0) d’une fenêtre qui finit à `finA`, sur une durée totale `dureeMs`. */
export function useFractionRestante(finA: number | null, dureeMs: number, maintenant: () => number): number {
  const [f, setF] = useState(1);
  useEffect(() => {
    if (finA === null) return;
    const calcul = () => setF(Math.min(1, Math.max(0, (finA - maintenant()) / dureeMs)));
    const premier = setTimeout(calcul, 0);
    const id = setInterval(calcul, 100);
    return () => {
      clearTimeout(premier);
      clearInterval(id);
    };
  }, [finA, dureeMs, maintenant]);
  return finA === null ? 1 : f;
}
