"use client";

// Petits sons communs aux mini-jeux, synthétisés dans le contexte audio de la page (lib/son.ts) : aucun fichier. Muets si le
// Capitaine a coupé le son, ou tant que le navigateur l’interdit.
import { useEffect } from "react";
import { useCompteARebours } from "../lib/horloge";
import { contexteAudio, lireSonCoupe } from "../lib/son";
import { jouerSon } from "../lib/sons";

export function sonner(type: OscillatorType, notes: readonly { de: number; vers: number; dans: number; duree: number; volume: number }[]): void {
  const c = lireSonCoupe() ? null : contexteAudio();
  if (c?.state !== "running") return;
  for (const n of notes) {
    const debut = c.currentTime + n.dans;
    const [source, gain] = [c.createOscillator(), c.createGain()];
    source.type = type;
    source.frequency.setValueAtTime(n.de, debut);
    source.frequency.exponentialRampToValueAtTime(n.vers, debut + n.duree);
    gain.gain.setValueAtTime(n.volume, debut);
    gain.gain.exponentialRampToValueAtTime(0.0001, debut + n.duree);
    source.connect(gain).connect(c.destination);
    source.start(debut);
    source.stop(debut + n.duree + 0.02);
  }
}

/** Quelqu’un a trouvé : deux notes qui montent, plus haut pour chaque joueur de plus. */
export function sonnerTrouve(rang: number): void {
  const base = 440 * 2 ** (Math.min(rang - 1, 7) / 12);
  sonner("triangle", [
    { de: base, vers: base, dans: 0, duree: 0.12, volume: 0.13 },
    { de: base * 1.5, vers: base * 1.5, dans: 0.1, duree: 0.24, volume: 0.13 },
  ]);
}

/** Un tic par seconde, les cinq dernières. */
export function useSonFin(finA: number | null, maintenant: () => number): void {
  const s = useCompteARebours(finA, maintenant);
  useEffect(() => {
    if (s !== null && s > 0 && s <= 5) jouerSon("compteur_tic");
  }, [s]);
}
