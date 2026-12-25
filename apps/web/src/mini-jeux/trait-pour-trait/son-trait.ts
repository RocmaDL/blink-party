"use client";

// Les sons du jeu à la télé, synthétisés dans le contexte audio commun (lib/son.ts) : aucun fichier. Muet si le Capitaine a
// coupé le son, ou tant que le navigateur l’interdit. Tout se voit aussi : le jeu se joue sans le son.
import { useEffect, useRef } from "react";
import { jouerSon } from "../../lib/sons";
import { sonner, sonnerTrouve } from "../notes";

/** Une lettre se plante : un « ploc » de terre, puis son petit rebond. De plus en plus haut au fil du mot. */
export function sonnerLettre(rang: number): void {
  const base = 240 * 2 ** (Math.min(rang, 12) / 12);
  sonner("sine", [
    { de: base * 1.9, vers: base, dans: 0, duree: 0.13, volume: 0.24 },
    { de: base * 2.4, vers: base * 1.5, dans: 0.17, duree: 0.07, volume: 0.09 },
  ]);
}

/** Les moments de la scène. Ce qui est déjà là quand la télé s’ouvre ne se rejoue pas. */
export function useSonScene(trouves: number, revele: boolean): void {
  const avant = useRef({ trouves, revele });
  useEffect(() => {
    const a = avant.current;
    avant.current = { trouves, revele };
    if (revele && !a.revele) {
      if (trouves > 0) jouerSon("victoire_manche");
      else sonner("triangle", [{ de: 330, vers: 247, dans: 0, duree: 0.4, volume: 0.1 }]);
    } else if (!revele && trouves > a.trouves) sonnerTrouve(trouves);
  }, [trouves, revele]);
}
