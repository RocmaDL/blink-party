"use client";

// La télé répond aux joueurs pendant « Compte juste » : une note par réponse reçue, le compte qui grimpe à la révélation, une
// fanfare si quelqu’un tombe juste. La musique de fond est déclarée dans le registre (../index.ts). Tout se voit aussi.
import { useEffect, useRef } from "react";
import { jouerSon } from "../../lib/sons";
import { sonner, sonnerTrouve } from "../notes";
import { COMPTE_DEPART_MS, COMPTE_MS, VERDICT_MS } from "./bocal";

/** Une note par réponse, de plus en plus haut. Les réponses déjà là quand la télé s’ouvre ne sonnent pas. */
export function useSonReponses(repondus: number): void {
  const avant = useRef(repondus);
  useEffect(() => {
    if (repondus > avant.current) sonnerTrouve(repondus);
    avant.current = repondus;
  }, [repondus]);
}

const MARCHES = 8;

/** Le compte grimpe avec le nombre à l’écran et se pose. Au verdict : une fanfare pour un compte juste, sinon deux notes. `pot` : null hors de la révélation. */
export function useSonCompte(pot: number | null, justes: number): void {
  useEffect(() => {
    if (pot === null) return;
    const attentes = Array.from({ length: MARCHES + 1 }, (_, i) =>
      setTimeout(() => {
        const f = 330 * 2 ** (i / MARCHES);
        sonner("triangle", [{ de: f, vers: f, dans: 0, duree: 0.09, volume: 0.07 }]);
      }, COMPTE_DEPART_MS + (COMPTE_MS * i) / MARCHES),
    );
    attentes.push(
      setTimeout(() => {
        if (justes > 0) jouerSon("victoire_manche");
        else sonner("triangle", [{ de: 660, vers: 660, dans: 0, duree: 0.14, volume: 0.12 }, { de: 880, vers: 880, dans: 0.12, duree: 0.3, volume: 0.12 }]);
      }, VERDICT_MS),
    );
    return () => attentes.forEach(clearTimeout);
  }, [pot, justes]);
}
