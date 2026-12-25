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

/** Les dernières secondes de l’intro d’un mini-jeu se comptent sur tous les écrans : personne n’est pris de court. */
const DEPART_S = 3;

/** 3, 2, 1 avant le début d’un mini-jeu ; `null` le reste du temps. */
export function useDepart(etat: { sousPhase: string | null; phaseFinA: number | null; pause?: unknown }, maintenant: () => number): number | null {
  const s = useCompteARebours(etat.sousPhase === "intro" && !etat.pause ? etat.phaseFinA : null, maintenant);
  return s !== null && s > 0 && s <= DEPART_S ? s : null;
}

/** Part restante (1 → 0) d’une fenêtre qui finit à `finA`, sur une durée totale `dureeMs`. */
export function useFractionRestante(finA: number | null, dureeMs: number, maintenant: () => number): number {
  // Juste dès la première image : une jauge qui apparaît en cours de route ne se montre pas pleine avant de redescendre.
  const [f, setF] = useState(() => (finA === null ? 1 : Math.min(1, Math.max(0, (finA - maintenant()) / dureeMs))));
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
