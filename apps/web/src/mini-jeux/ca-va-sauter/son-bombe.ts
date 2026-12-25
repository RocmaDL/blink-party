"use client";

// Les sons du jeu à la télé, synthétisés dans le contexte audio commun (lib/son.ts) : aucun fichier. Muet si le Capitaine
// a coupé le son, ou tant que le navigateur l’interdit. Tout suit la mèche ; rien ne dit quand la bombe va sauter.

import { useEffect, useRef } from "react";
import { longueurMeche, type FaitSauter, type MecheSauter } from "@blink/shared";
import { contexteAudio, lireSonCoupe } from "../../lib/son";
import { jouerSon } from "../../lib/sons";
import { battement, boum, grain, note, sifflement } from "./synthese";
import { entreDeuxTics, hauteurDuTic, tempsDe } from "./logique";

function pret(): AudioContext | null {
  if (lireSonCoupe()) return null;
  const c = contexteAudio();
  return c?.state === "running" ? c : null;
}

/** Entre deux battements de cœur. */
const COEUR_MS = 880;

export function useSonBombe(meche: MecheSauter | null, maintenant: () => number, fait: FaitSauter | null): void {
  const heure = useRef(maintenant);
  useEffect(() => {
    heure.current = maintenant;
  }, [maintenant]);
  const courante = useRef(meche);
  useEffect(() => {
    courante.current = meche;
  }, [meche]);
  const allumee = meche !== null;

  // Le tic-tac, le grésillement et le cœur : une horloge courte qui relit la mèche, sans repartir à chaque passage.
  useEffect(() => {
    if (!allumee) return;
    let tic = true;
    let prochainTic = 0;
    let prochainGrain = 0;
    let prochainCoeur = 0;
    let siffle: (() => void) | null = null;
    const id = window.setInterval(() => {
      const m = courante.current;
      const c = pret();
      if (!m || !c) return;
      const t = performance.now();
      const reste = longueurMeche(m, heure.current());
      const temps = tempsDe(reste);
      if (reste > 0) {
        siffle?.();
        siffle = null;
        if (t >= prochainTic) {
          const f = hauteurDuTic(reste);
          note(c, "triangle", tic ? f : f * 0.74, tic ? f * 0.92 : f * 0.68, 0.05, 0.17 + 0.13 * (1 - reste));
          tic = !tic;
          prochainTic = t + entreDeuxTics(reste);
        }
        if (t >= prochainGrain) {
          grain(c, 0.035 + 0.09 * (1 - reste));
          prochainGrain = t + 45 + Math.random() * (60 + 170 * reste);
        }
      } else siffle ??= sifflement(c);
      // Flamme dedans : le tic-tac s’est arrêté net, il ne reste que le cœur et le sifflement.
      if ((temps === "panique" || temps === "dedans") && t >= prochainCoeur) {
        battement(c, temps === "dedans" ? 0.42 : 0.3);
        prochainCoeur = t + COEUR_MS;
      }
    }, 25);
    return () => {
      window.clearInterval(id);
      siffle?.();
    };
  }, [allumee]);

  // Un fait déjà là quand l’écran s’ouvre (télé rechargée) ne se rejoue pas.
  const entendu = useRef(fait?.n ?? null);
  useEffect(() => {
    if (!fait || fait.n === entendu.current) return;
    entendu.current = fait.n;
    const c = pret();
    if (!c) return;
    // Trois dixièmes de silence, puis l’explosion : comme à l’image.
    if (fait.type === "boum") boum(c, 0.3);
    else if (fait.type === "refus") note(c, "triangle", 230, 170, 0.18, 0.34);
    else if (fait.type === "valide") {
      if (fait.vie) jouerSon("victoire_manche");
      else note(c, "triangle", 520, 880, 0.16, 0.34);
      // Le soupir de celui qui s’en sort la flamme dedans.
      if (fait.inExtremis) note(c, "sine", 980, 330, 0.5, 0.2, 0.16);
    }
  }, [fait]);
}
