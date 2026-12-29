"use client";

// Ce que l’image fait au rythme du son : la caméra sursaute à chaque battement, l’image se déchire à chaque panne, le courant lâche
// au point de non-retour, la terre saute à chaque pas de la bête, et ses mâchoires claquent à la fausse fin. Animations lancées à la main (Web Animations) : rien ne repasse par React. Rien en mouvement réduit.
// Une panne ne fait qu’un seul éclaircissement, et jamais deux pannes en une demi-seconde : moins de trois éclairs par seconde.

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { FEINTE_MS } from "./logique";
import type { Pouls } from "./son-bombe";

export interface BoitesDuPouls {
  camera: RefObject<HTMLDivElement | null>;
  tunnel: RefObject<HTMLElement | null>;
  noir: RefObject<HTMLElement | null>;
  neige: RefObject<HTMLCanvasElement | null>;
}

const PANNES = 3;
/** Le temps minimum entre deux images qui décrochent. */
const DECROCHE_MS = 2600;
/** Les mâchoires restent serrées, puis se rouvrent. */
const MORSURE = { fermer: 90, tenir: 170, ouvrir: 420 };

export function usePouls(): BoitesDuPouls & { battre: (quoi: Pouls, folie: number) => void } {
  const camera = useRef<HTMLDivElement>(null);
  const tunnel = useRef<HTMLElement>(null);
  const noir = useRef<HTMLElement>(null);
  const neige = useRef<HTMLCanvasElement>(null);
  const fin = useRef(0);
  const degel = useRef(0);
  const reposA = useRef(0);
  const decrocheA = useRef(0);
  useEffect(() => () => {
    window.clearTimeout(fin.current);
    window.clearTimeout(degel.current);
    window.clearTimeout(reposA.current);
  }, []);

  const battre = useCallback((quoi: Pouls, folie: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cadre = camera.current;
    if (quoi === "coeur") {
      cadre?.animate([{ scale: 1 }, { scale: 1.007 + 0.026 * folie, offset: 0.2 }, { scale: 1 }], { duration: 300, easing: "ease-out" });
      tunnel.current?.animate([{ scale: 1 }, { scale: 0.95 - 0.13 * folie, offset: 0.25 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
      return;
    }
    if (quoi === "coupure") {
      noir.current?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.62 }, { opacity: 0 }], { duration: 1150, easing: "ease-in" });
      cadre?.animate([{ translate: "0 0" }, { translate: "-26px 16px", offset: 0.12 }, { translate: "20px -12px", offset: 0.3 }, { translate: "-10px 6px", offset: 0.55 }, { translate: "0 0" }], { duration: 620 });
      return;
    }
    if (!cadre) return;
    const animer = (quoi: string, images: Keyframe[], options: KeyframeAnimationOptions) => cadre.querySelector(quoi)?.animate(images, options);
    // Sans cela, une animation attend d’être dessinée pour partir, et l’image traîne derrière le son.
    const surLeSon = (a: Animation | undefined) => {
      if (a && document.timeline.currentTime !== null) a.startTime = document.timeline.currentTime;
    };
    if (quoi === "pas") {
      const bas = 7 + 15 * folie;
      cadre.animate([{ translate: "0 0" }, { translate: `0 ${bas}px`, offset: 0.14 }, { translate: `0 ${-0.4 * bas}px`, offset: 0.42 }, { translate: "0 0" }], { duration: 300 });
      animer(".cvs-tele-cercle", [{ translate: "0 0" }, { translate: `0 ${-10 - 18 * folie}px`, offset: 0.35, easing: "ease-in" }, { translate: "0 0" }], { duration: 300, easing: "ease-out" });
      animer(".cvs-tele-ombre", [{ scale: 1 }, { scale: 1.03 + 0.04 * folie, offset: 0.16 }, { scale: 1 }], { duration: 440, easing: "ease-out" });
      return;
    }
    if (quoi === "grogne") {
      animer(".cvs-tele-ombre__gueule", [{ scale: "1 1" }, { scale: "1.03 2.3", offset: 0.3 }, { scale: "1.05 2.6", offset: 0.65 }, { scale: "1 1" }], { duration: 1400, easing: "ease-in-out" });
      animer(".cvs-tele-ombre__yeux", [{ scale: "1 1" }, { scale: "1.08 0.62", offset: 0.35 }, { scale: "1.1 0.6", offset: 0.65 }, { scale: "1 1" }], { duration: 1400, easing: "ease-in-out" });
      return;
    }
    if (quoi === "feinte") {
      // Tout se fige dans le noir. Des yeux avancent. Puis les mâchoires.
      cadre.dataset.feinte = "";
      cadre.dataset.morsure = "";
      window.clearTimeout(degel.current);
      window.clearTimeout(reposA.current);
      degel.current = window.setTimeout(() => delete cadre.dataset.feinte, FEINTE_MS);
      reposA.current = window.setTimeout(() => delete cadre.dataset.morsure, FEINTE_MS + MORSURE.tenir + MORSURE.ouvrir);
      surLeSon(noir.current?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], { duration: FEINTE_MS / 0.72, easing: "linear" }));
      surLeSon(animer(".cvs-tele-guet", [{ opacity: 0, scale: 0.55 }, { opacity: 0, scale: 0.55, offset: 0.2 }, { opacity: 1, scale: 0.6, offset: 0.34 }, { opacity: 1, scale: 1.25 }], { duration: FEINTE_MS, easing: "ease-in" }));
      const total = FEINTE_MS + MORSURE.tenir + MORSURE.ouvrir;
      const [part, clac, lache] = [FEINTE_MS - MORSURE.fermer, FEINTE_MS, FEINTE_MS + MORSURE.tenir].map((ms) => ms / total);
      for (const [cote, loin] of [["haut", "0 -820px"], ["bas", "0 820px"]] as const) {
        surLeSon(animer(`.cvs-tele-machoire--${cote}`, [{ translate: loin }, { translate: loin, offset: part as number, easing: "ease-in" }, { translate: "0 0", offset: clac as number }, { translate: "0 0", offset: lache as number, easing: "ease-in" }, { translate: loin }], { duration: total }));
      }
      surLeSon(cadre.animate([{ translate: "0 0", scale: 1.14 }, { translate: "-30px 24px", scale: 1.12, offset: 0.12 }, { translate: "24px -18px", scale: 1.07, offset: 0.32 }, { translate: "-12px 8px", scale: 1.03, offset: 0.6 }, { translate: "0 0", scale: 1 }], { duration: 560, delay: FEINTE_MS }));
      return;
    }
    // De temps en temps, au plus fort, l’image décroche : elle bascule et se jette en avant. Jamais deux fois de suite, sinon la
    // pancarte claire balaie l’écran comme un éclair.
    if (folie > 0.3 && performance.now() > decrocheA.current && Math.random() < 0.4) {
      decrocheA.current = performance.now() + DECROCHE_MS;
      const [sens, dx] = [Math.random() < 0.5 ? -1 : 1, Math.round(Math.random() * 80 - 40)];
      cadre.animate([{ rotate: `${sens * (3 + 5 * folie)}deg`, scale: 1.24, translate: `${dx}px 20px` }, { rotate: `${sens * (2 + 3 * folie)}deg`, scale: 1.2, translate: `${-dx}px -10px` }], { duration: 170 + 150 * folie });
    }
    const duree = 110 + 170 * folie;
    cadre.dataset.panne = String(1 + Math.floor(Math.random() * PANNES));
    window.clearTimeout(fin.current);
    fin.current = window.setTimeout(() => delete cadre.dataset.panne, duree);
    const y = Math.round(Math.random() * 60);
    neige.current?.animate([{ opacity: 0.16 + 0.22 * folie, translate: `0 -${y}px` }, { opacity: 0, translate: `0 ${y}px` }], { duration: duree + 60 });
  }, []);
  return { camera, tunnel, noir, neige, battre };
}

// ---------- L’image déchirée ----------

/** Pour chaque panne, les bandes qui glissent : le haut, la hauteur, et le décalage de −1 à 1. */
const BANDES: readonly (readonly (readonly [number, number, number])[])[] = [
  [[-60, 90, 0.5], [120, 34, -0.9], [300, 120, 0.35], [560, 26, 1], [770, 90, -0.55]],
  [[40, 60, -0.7], [210, 22, 1], [410, 70, -0.4], [505, 150, 0.6], [860, 60, 0.9]],
  [[-60, 40, -1], [160, 150, 0.45], [365, 18, -1], [640, 110, -0.6], [905, 70, 0.7]],
];

/** Une carte de déplacement se lit dans les couleurs : le rouge dit de combien l’image glisse à cet endroit. Personne ne voit cette couleur. */
const decalage = (d: number) => `rgb(${Math.round(128 + 127 * d)} 128 128)`; // design-ok: une donnée pour le filtre, jamais affichée

/** Des bandes de l’image se décalent, et le rouge se sépare du reste. Posé 0,1 à 0,3 s à la fois, sur la caméra seulement : les lettres restent lisibles. */
export function FiltresPanne() {
  return (
    <svg className="cvs-tele-filtres" width="0" height="0" aria-hidden="true">
      {BANDES.map((bandes, i) => (
        <filter key={i} id={`cvs-panne-${i + 1}`} x="-7%" y="-7%" width="114%" height="114%" colorInterpolationFilters="sRGB">
          <feFlood floodColor={decalage(0)} result="b0" />
          {bandes.map(([y, h, d], k) => <feFlood key={k} x="-140" y={y} width="2010" height={h} floodColor={decalage(d)} result={`b${k + 1}`} />)}
          <feMerge result="carte">{[0, ...bandes.map((_, k) => k + 1)].map((k) => <feMergeNode key={k} in={`b${k}`} />)}</feMerge>
          <feDisplacementMap in="SourceGraphic" in2="carte" scale="150" xChannelSelector="R" yChannelSelector="G" result="dechiree" />
          <feColorMatrix in="dechiree" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="rouge" />
          <feColorMatrix in="dechiree" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="reste" />
          <feOffset in="rouge" dx={i === 1 ? 16 : -16} result="rougeDecale" />
          <feOffset in="reste" dx={i === 1 ? -9 : 9} result="resteDecale" />
          <feBlend in="rougeDecale" in2="resteDecale" mode="screen" />
        </filter>
      ))}
    </svg>
  );
}

/** La neige d’une télé qui perd le signal : dessinée une seule fois, montrée à chaque panne. */
export function Neige({ toile }: { toile: RefObject<HTMLCanvasElement | null> }) {
  useEffect(() => {
    const c = toile.current?.getContext("2d");
    if (!c) return;
    const image = c.createImageData(320, 200);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = Math.random() < 0.5 ? 20 : 150 + Math.random() * 90;
      image.data.set([v, v, v, 255], i);
    }
    c.putImageData(image, 0, 0);
  }, [toile]);
  return <canvas ref={toile} className="cvs-tele-neige" width={320} height={200} aria-hidden="true" />;
}
