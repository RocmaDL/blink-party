"use client";

// La mèche de la bombe en cours. Le serveur dit quand la flamme entre dans la bombe, jamais quand la bombe saute.
// La flamme avance à chaque image, écrite directement dans le dessin : React ne redessine qu’au changement de temps.

import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { longueurMeche, type MecheSauter } from "@blink/shared";
import { boutDeMeche, MECHE_TRACE, tempsDe, type Temps } from "./logique";

/**
 * Appelle `peindre` à chaque image avec ce qui reste de mèche, et rend le temps en cours. Sans mèche (`null`), `peindre`
 * reçoit une fois `fixe` : 1 quand la bombe dort, 0 quand elle vient de sauter. `fixe` nul : la mèche reste où elle est.
 */
export function useMeche(meche: MecheSauter | null, fixe: number | null, maintenant: () => number, peindre: (reste: number) => void): Temps {
  const [temps, setTemps] = useState<Temps>("calme");
  // Une autre mèche : son temps compte tout de suite. Sinon l’écran resterait rouge une image sur une bombe neuve.
  // Comparée par ses heures : chaque lettre tapée envoie un nouvel objet pour la même mèche.
  const cle = meche && `${meche.debutA} ${meche.finA}`;
  const [vue, setVue] = useState(cle);
  if (cle !== vue) {
    setVue(cle);
    if (meche) setTemps(tempsDe(meche.reste));
  }
  const dernier = useRef({ peindre, maintenant });
  useLayoutEffect(() => {
    dernier.current = { peindre, maintenant };
  });
  const { reste = 1, debutA = 0, finA = 0 } = meche ?? {};
  const allumee = meche !== null;
  useLayoutEffect(() => {
    if (!allumee) {
      if (fixe !== null) dernier.current.peindre(fixe);
      return;
    }
    let id = 0;
    const image = () => {
      const r = longueurMeche({ reste, debutA, finA }, dernier.current.maintenant());
      dernier.current.peindre(r);
      setTemps(tempsDe(r));
      id = requestAnimationFrame(image);
    };
    dernier.current.peindre(longueurMeche({ reste, debutA, finA }, dernier.current.maintenant()));
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [allumee, fixe, reste, debutA, finA]);
  return allumee || fixe === null ? temps : tempsDe(fixe);
}

/** Ce qu’une mèche sait faire : brûler jusqu’à `reste`. */
export interface MecheVive {
  bruler(reste: number): void;
}

const FLAMME = "M0 16C-22 16-26-6-12-20-9-12-4-12-3-20-3-32 4-40 10-46 10-32 26-24 24-4 23 9 13 16 0 16Z";
const COEUR_FLAMME = "M1 9C-9 9-11-1-4-9 0-4 5-8 6-16 14-8 15 9 1 9Z";

function Flamme({ echelle }: { echelle: number }) {
  return (
    <g transform={`scale(${echelle})`}>
      <g className="cvs-flamme">
        <path d={FLAMME} fill="var(--c-cueillette)" stroke="var(--c-nuit)" strokeWidth="6" strokeLinejoin="round" />
        <path d={COEUR_FLAMME} fill="var(--c-lampe)" />
      </g>
      <g className="cvs-etincelles" fill="none" stroke="var(--c-lampe)" strokeWidth="5" strokeLinecap="round">
        <path d="M-26 2-40 8" />
        <path d="M28-14 42-24" />
        <path d="M-22-28-32-42" />
        <path d="M24 12 38 20" />
      </g>
    </g>
  );
}

/** Le brûlé au bout de la corde, sous la flamme. */
const Braise = () => <circle r="13" fill="var(--c-rue)" stroke="var(--c-store)" strokeWidth="5" />;

/** La mèche de la télé, dans le repère de la bombe (420 px) : elle monte du bouchon. `allumee` : la flamme se voit. */
export function MecheTele({ ref, allumee, depart = 1 }: { ref?: Ref<MecheVive>; allumee: boolean; depart?: number }) {
  const id = useId();
  const coupe = useRef<SVGRectElement>(null);
  const bout = useRef<SVGGElement>(null);
  const debut = boutDeMeche(depart);
  useImperativeHandle(ref, () => ({
    bruler(reste) {
      const { x, y } = boutDeMeche(reste);
      coupe.current?.setAttribute("y", y.toFixed(1));
      bout.current?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      bout.current?.setAttribute("opacity", reste > 0 ? "1" : "0");
    },
  }), []);
  return (
    <svg className="cvs-meche" viewBox="0 -300 420 400" aria-hidden="true">
      <clipPath id={id}><rect ref={coupe} x="0" y={debut.y} width="420" height="500" /></clipPath>
      <g clipPath={`url(#${id})`} fill="none" strokeLinejoin="round">
        <path d={MECHE_TRACE} stroke="var(--c-nuit)" strokeWidth="30" />
        <path d={MECHE_TRACE} stroke="var(--d-ambre)" strokeWidth="17" />
        <path d={MECHE_TRACE} stroke="var(--d-terre)" strokeWidth="17" strokeDasharray="6 14" />
      </g>
      <g ref={bout} transform={`translate(${debut.x} ${debut.y})`}>
        {allumee && <><Braise /><Flamme echelle={1.55} /></>}
      </g>
    </svg>
  );
}

// ---------- La même mèche, en travers du téléphone ----------

/** De la bombe, à gauche, jusqu’au bord droit : 340 px de long dans un dessin de 360 × 34. */
const X0 = 32;
const X1 = 344;
const TRACE_TELEPHONE = `M${Array.from({ length: 61 }, (_, i) => `${(X0 + ((X1 - X0) * i) / 60).toFixed(1)} ${(19 + Math.sin(i * 0.42) * 3.4).toFixed(1)}`).join("L")}`;

export function MecheTelephone({ ref, allumee }: { ref?: Ref<MecheVive>; allumee: boolean }) {
  const id = useId();
  const coupe = useRef<SVGRectElement>(null);
  const bout = useRef<SVGGElement>(null);
  const xDe = (reste: number) => X0 - 4 + (X1 - X0 + 4) * reste;
  const yDe = (x: number) => 19 + Math.sin(((x - X0) / (X1 - X0)) * 60 * 0.42) * 3.4;
  useImperativeHandle(ref, () => ({
    bruler(reste) {
      const x = xDe(reste);
      coupe.current?.setAttribute("width", x.toFixed(1));
      bout.current?.setAttribute("transform", `translate(${x.toFixed(1)} ${yDe(x).toFixed(1)})`);
      bout.current?.setAttribute("opacity", reste > 0 ? "1" : "0");
    },
  }));
  return (
    <svg className="cvs-tel-meche" viewBox="0 0 360 34" aria-hidden="true">
      <clipPath id={id}><rect ref={coupe} x="0" y="0" width={xDe(1)} height="34" /></clipPath>
      <g clipPath={`url(#${id})`} fill="none" strokeLinejoin="round">
        <path d={TRACE_TELEPHONE} stroke="var(--c-rue)" strokeWidth="11" />
        <path d={TRACE_TELEPHONE} stroke="var(--d-ambre)" strokeWidth="6" />
        <path d={TRACE_TELEPHONE} stroke="var(--d-terre)" strokeWidth="6" strokeDasharray="3 6" />
      </g>
      <g ref={bout} transform={`translate(${xDe(1)} 19)`}>{allumee && <Flamme echelle={0.44} />}</g>
      <g className="cvs-tel-meche__bombe">
        <circle cx="17" cy="19" r="13" fill="var(--c-store)" stroke="var(--c-rue)" strokeWidth="3" />
        <rect x="26" y="13" width="8" height="12" rx="2" fill="var(--c-argent)" stroke="var(--c-rue)" strokeWidth="2.5" />
        <circle cx="13" cy="16" r="2.6" fill="var(--c-rue)" /><circle cx="21" cy="16" r="2.6" fill="var(--c-rue)" />
      </g>
    </svg>
  );
}

/** Un battement de cœur dans la main, sur les téléphones qui vibrent. Ailleurs, la mèche et la couleur suffisent. */
export function useBattementEnMain(actif: boolean): void {
  useEffect(() => {
    if (!actif) return;
    const battre = () => navigator.vibrate?.([45, 110, 70]);
    battre();
    const id = window.setInterval(battre, 900);
    return () => {
      window.clearInterval(id);
      navigator.vibrate?.(0);
    };
  }, [actif]);
}
