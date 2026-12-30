"use client";

// Ce que l’image fait au rythme du son : l’ombre de la bête bat comme un cœur, l’image se déchire à chaque panne, ses paupières se
// ferment au point de non-retour, la terre saute à chaque pas de la bête, et ses mâchoires claquent à la fausse fin. Animations
// lancées à la main (Web Animations) : rien ne repasse par React. Rien en mouvement réduit.
// Trois éclairs par seconde au plus : pas et pannes se partagent deux secousses par seconde (logique.ts), et chacune ne fait
// qu’un aller-retour.

import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { compterSecousse, FEINTE_MS, SECOUSSES_MAX } from "./logique";
import type { Pouls } from "./son-bombe";

export interface BoitesDuPouls {
  camera: RefObject<HTMLDivElement | null>;
  paupieres: RefObject<HTMLDivElement | null>;
  neige: RefObject<HTMLCanvasElement | null>;
}

const PANNES = 3;
/** Le temps minimum entre deux images qui décrochent. */
const DECROCHE_MS = 2600;
/** Les mâchoires restent serrées, puis lâchent. */
const MORSURE = { fermer: 90, tenir: 170, lacher: 260 };
/** Les paupières de l’image : fermées d’un coup, rouvertes plus doucement. */
const PAUPIERE = { fermer: 110, ouvrir: 320 };

/** `fige` : l’image s’arrête net avant l’explosion. */
export function usePouls(fige: boolean): BoitesDuPouls & { battre: (quoi: Pouls, folie: number) => void } {
  const camera = useRef<HTMLDivElement>(null);
  const paupieres = useRef<HTMLDivElement>(null);
  const neige = useRef<HTMLCanvasElement>(null);
  const fin = useRef(0);
  const degel = useRef(0);
  const reposA = useRef(0);
  const calmeA = useRef(0);
  const decrocheA = useRef(0);
  const secousses = useRef<number[]>([]);
  useEffect(() => () => {
    window.clearTimeout(fin.current);
    window.clearTimeout(degel.current);
    window.clearTimeout(reposA.current);
    window.clearTimeout(calmeA.current);
  }, []);
  // La panne, le pas ou la morsure en cours s’arrête avec elle : finie en pleine image figée, elle ferait un éclair de plus.
  useLayoutEffect(() => {
    const cadre = camera.current;
    if (!fige || !cadre) return;
    for (const moment of ["panne", "feinte", "morsure", "grand"]) delete cadre.dataset[moment];
    for (const a of cadre.getAnimations({ subtree: true })) if (!(a instanceof CSSAnimation)) a.finish();
  }, [fige]);

  const battre = useCallback((quoi: Pouls, folie: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cadre = camera.current;
    if (!cadre) return;
    const animer = (quoi: string, images: Keyframe[], options: KeyframeAnimationOptions) => cadre.querySelector(quoi)?.animate(images, options);
    if (quoi === "coeur") {
      // Jusqu’à trois fois par seconde : dans la panique, seule l’ombre bat. Ses bords sont pâles, ils ne clignotent pas.
      if (folie > 0) animer(".cvs-tele-ombre__corps", [{ scale: 1 }, { scale: 1.012, offset: 0.2 }, { scale: 1 }], { duration: 300, easing: "ease-out" });
      else cadre.animate([{ scale: 1 }, { scale: 1.007, offset: 0.2 }, { scale: 1 }], { duration: 300, easing: "ease-out" });
      return;
    }
    const secouer = (): boolean => {
      const comptees = compterSecousse(secousses.current, performance.now());
      if (comptees) secousses.current = comptees;
      return comptees !== null;
    };
    /** Rien d’autre ne secoue l’image jusqu’à une seconde après ces `ms`. */
    const seul = (ms: number) => {
      const jusqua = Math.max(performance.now() + ms, ...secousses.current);
      secousses.current = Array.from({ length: SECOUSSES_MAX }, () => jusqua);
    };
    /** Un grand moment bouge déjà toute l’image. Si la bombe passe d’ici une seconde après lui, la table tourne d’un coup (tele-sauter.css). */
    const grandMoment = (ms: number) => {
      seul(ms);
      cadre.dataset.grand = "";
      window.clearTimeout(calmeA.current);
      calmeA.current = window.setTimeout(() => delete cadre.dataset.grand, ms + 1000);
    };
    /** L’image cligne : celle du bas puis celle du haut, closes pendant `clos` ms. */
    const cligner = (clos: number) => [...(paupieres.current?.children ?? [])].map((paupiere, i) => {
      const total = PAUPIERE.fermer + clos + PAUPIERE.ouvrir;
      const ouverte = { translate: i ? "0 -1000px" : "0 1000px" };
      return paupiere.animate([{ ...ouverte, easing: "ease-in" }, { translate: "0 0", offset: PAUPIERE.fermer / total }, { translate: "0 0", offset: (PAUPIERE.fermer + clos) / total, easing: "ease-in-out" }, ouverte], { duration: total });
    });
    if (quoi === "passage") return seul(0);
    if (quoi === "vent") {
      // Un seul par seconde, sans rien d’autre : en fin de partie, ils sont six à pouvoir souffler ensemble.
      if (!secouer()) return;
      seul(0);
      animer(".cvs-tele-rafale", [{ translate: "0 0" }, { translate: "26px 0", offset: 0.3 }, { translate: "0 0" }], { duration: 640, easing: "ease-in-out" });
      animer(".cvs-tele-vent", [{ opacity: 0, translate: "-420px 0" }, { opacity: 0.8, offset: 0.3 }, { opacity: 0, translate: "420px 0" }], { duration: 700, easing: "ease-out" });
      return;
    }
    if (quoi === "coupure") {
      grandMoment(1000);
      cligner(560);
      cadre.animate([{ translate: "0 0" }, { translate: "-26px 16px", offset: 0.2 }, { translate: "0 0" }], { duration: 420 });
      return;
    }
    // Sans cela, une animation attend d’être dessinée pour partir, et l’image traîne derrière le son.
    const surLeSon = (a: Animation | undefined) => {
      if (a && document.timeline.currentTime !== null) a.startTime = document.timeline.currentTime;
    };
    if (quoi === "pas") {
      if (!secouer()) return;
      cadre.animate([{ translate: "0 0" }, { translate: `0 ${7 + 15 * folie}px`, offset: 0.18 }, { translate: "0 0" }], { duration: 300 });
      animer(".cvs-tele-table", [{ translate: "0 0" }, { translate: `0 ${-10 - 18 * folie}px`, offset: 0.35, easing: "ease-in" }, { translate: "0 0" }], { duration: 300, easing: "ease-out" });
      animer(".cvs-tele-ombre", [{ scale: 1 }, { scale: 1.03 + 0.04 * folie, offset: 0.16 }, { scale: 1 }], { duration: 440, easing: "ease-out" });
      return;
    }
    if (quoi === "grogne") {
      animer(".cvs-tele-ombre__gueule", [{ scale: "1 1" }, { scale: "1.03 2.3", offset: 0.3 }, { scale: "1.05 2.6", offset: 0.65 }, { scale: "1 1" }], { duration: 1400, easing: "ease-in-out" });
      animer(".cvs-tele-ombre__yeux", [{ scale: "1 1" }, { scale: "1.08 0.62", offset: 0.35 }, { scale: "1.1 0.6", offset: 0.65 }, { scale: "1 1" }], { duration: 1400, easing: "ease-in-out" });
      return;
    }
    if (quoi === "feinte") {
      // Tout se fige, les paupières closes. Des yeux avancent. Puis les mâchoires.
      grandMoment(FEINTE_MS);
      cadre.dataset.feinte = "";
      cadre.dataset.morsure = "";
      window.clearTimeout(degel.current);
      window.clearTimeout(reposA.current);
      degel.current = window.setTimeout(() => delete cadre.dataset.feinte, FEINTE_MS);
      reposA.current = window.setTimeout(() => delete cadre.dataset.morsure, FEINTE_MS + MORSURE.tenir + MORSURE.lacher);
      cligner(FEINTE_MS - PAUPIERE.fermer).forEach(surLeSon);
      surLeSon(animer(".cvs-tele-guet", [{ opacity: 0, scale: 0.55 }, { opacity: 0, scale: 0.55, offset: 0.2 }, { opacity: 1, scale: 0.6, offset: 0.34 }, { opacity: 1, scale: 1.25 }], { duration: FEINTE_MS, easing: "ease-in" }));
      const total = FEINTE_MS + MORSURE.tenir + MORSURE.lacher;
      const [part, clac, lache] = [FEINTE_MS - MORSURE.fermer, FEINTE_MS, FEINTE_MS + MORSURE.tenir].map((ms) => ms / total);
      // Elles lâchent en s’effaçant : rouvertes en grand, leurs crocs repasseraient partout et feraient trop d’éclairs.
      for (const [cote, loin, ouvre] of [["haut", "0 -820px", "0 -150px"], ["bas", "0 820px", "0 150px"]] as const) {
        surLeSon(animer(`.cvs-tele-machoire--${cote}`, [{ translate: loin, opacity: 1 }, { translate: loin, offset: part as number, easing: "ease-in" }, { translate: "0 0", offset: clac as number }, { translate: "0 0", opacity: 1, offset: lache as number, easing: "ease-in" }, { translate: ouvre, opacity: 0 }], { duration: total }));
      }
      // Vers le haut : plus bas, la carte du mot mangerait les lettres.
      surLeSon(cadre.animate([{ translate: "-14px -24px", scale: 1.08 }, { translate: "0 0", scale: 1 }], { duration: 420, delay: FEINTE_MS, easing: "ease-out" }));
      return;
    }
    if (!secouer()) return;
    let duree = 110 + 170 * folie;
    // De temps en temps, au plus fort, l’image décroche : elle bascule et se jette en avant. Jamais deux fois de suite, sinon la
    // pancarte claire balaie l’écran comme un éclair.
    if (folie > 0.3 && performance.now() > decrocheA.current && Math.random() < 0.4) {
      decrocheA.current = performance.now() + DECROCHE_MS;
      // Figée de travers : si elle glissait, chaque trait balaierait l’écran. Remontée : agrandie, la pancarte passerait sous la carte du mot.
      const pose = { rotate: `${(Math.random() < 0.5 ? -1 : 1) * (3 + 4 * folie)}deg`, scale: 1.22, translate: `${Math.round(Math.random() * 80 - 40)}px -90px` };
      // Redressée avec la fin de la panne : l’une après l’autre, elles feraient un éclair de plus.
      duree = 170 + 150 * folie;
      cadre.animate([pose, pose], { duration: duree });
    }
    cadre.dataset.panne = String(1 + Math.floor(Math.random() * PANNES));
    window.clearTimeout(fin.current);
    fin.current = window.setTimeout(() => delete cadre.dataset.panne, duree);
    const y = Math.round(Math.random() * 60);
    neige.current?.animate([{ opacity: 0.16 + 0.22 * folie, translate: `0 -${y}px` }, { opacity: 0, translate: `0 ${y}px` }], { duration: duree + 60 });
  }, []);
  return { camera, paupieres, neige, battre };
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
