"use client";

// Le danger sort aussi des téléphones, fabriqué en direct : le compteur Geiger crépite dans la main de celui qui tient la bombe ;
// passé le point de non-retour, chaque téléphone de la table bipe sa note, et l’ensemble sonne faux ; l’explosion éclate partout.
// Aucune voix. Muet si le Capitaine a coupé le son, et tant que le navigateur attend un premier appui.

import { useEffect, useRef } from "react";
import { contexteAudio } from "../../lib/son";
import { creerLimite, creerPlafond, creerSouffle } from "./bruits";
import { exploser } from "./fracas";
import { crepitement, FIGE_MS, noteDuTelephone, SEUILS, vibration } from "./logique";
import { note } from "./synthese";

/** Une seule sortie par téléphone, retenue : une petite enceinte grésille vite. */
let sortie: AudioNode | null = null;
function sortieDe(c: AudioContext): AudioNode {
  if (sortie?.context !== c) sortie = creerLimite(c, creerPlafond(c));
  return sortie;
}

/** Assez souvent pour que les crépitements aient l’air tirés au hasard. */
const HORLOGE_MS = 25;

export function useSonTelephone({ aMoi, tension, boum, rang, coupe }: { aMoi: boolean; tension: number; boum: number | null; rang: number; coupe: boolean }): void {
  const courant = useRef({ aMoi, tension, rang, coupe });
  useEffect(() => {
    courant.current = { aMoi, tension, rang, coupe };
  }, [aMoi, tension, rang, coupe]);

  useEffect(() => {
    let avant = 0;
    let bipA = 0;
    let souffle: AudioBuffer | null = null;
    const id = window.setInterval(() => {
      const { aMoi: chezMoi, tension: t, rang: r, coupe: muet } = courant.current;
      const passe = avant < SEUILS.panique && t >= SEUILS.panique;
      avant = t;
      // Le calme ne fait pas naître le moteur du son : un téléphone de spectateur reste muet.
      if (muet || t < SEUILS.inquiet) return;
      const c = contexteAudio();
      if (!c || c.state !== "running") return;
      if (chezMoi && Math.random() < (crepitement(t) * HORLOGE_MS) / 1000) {
        souffle ??= creerSouffle(c);
        const s = c.createBufferSource();
        const f = c.createBiquadFilter();
        const g = c.createGain();
        s.buffer = souffle;
        f.type = "bandpass";
        f.frequency.value = 1900 + Math.random() * 1700;
        f.Q.value = 2.5;
        g.gain.setValueAtTime(0.9 + 0.9 * Math.random(), c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.014);
        s.connect(f).connect(g).connect(sortieDe(c));
        s.start(c.currentTime, Math.random(), 0.02);
      }
      const m = performance.now();
      if (passe) {
        // Deux hurlements qui tombent, sur tous les téléphones à la fois.
        for (const dans of [0, 0.42]) note(c, sortieDe(c), "sawtooth", 1180, 420, 0.36, 0.22, dans);
        bipA = m + 1100;
      }
      if (t >= SEUILS.panique && m >= bipA) {
        const hz = noteDuTelephone(r);
        note(c, sortieDe(c), "square", hz, hz * 0.99, 0.15, 0.2);
        bipA = m + (vibration(t, false)?.toutesLesMs ?? 1000);
      }
    }, HORLOGE_MS);
    return () => window.clearInterval(id);
  }, []);

  // Une explosion déjà là quand l’écran s’ouvre ne se rejoue pas.
  const vu = useRef(boum);
  useEffect(() => {
    if (boum === null || boum === vu.current) return;
    vu.current = boum;
    const c = courant.current.coupe ? null : contexteAudio();
    if (!c || c.state !== "running") return;
    // La même explosion qu’à la télé, en plus court : une petite enceinte ne rend que ses harmoniques.
    const id = window.setTimeout(() => !courant.current.coupe && exploser(c, sortieDe(c), 0.5), FIGE_MS);
    return () => window.clearTimeout(id);
  }, [boum]);
}
