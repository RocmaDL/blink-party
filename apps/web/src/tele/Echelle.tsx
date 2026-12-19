"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Canevas 1920 × 1080 (DESIGN.md) mis à l’échelle de la fenêtre : toutes les tailles de la DA restent exactes. */
export function Echelle({ children, fixe }: { children: ReactNode; fixe?: { largeur: number; hauteur: number } }) {
  const ref = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(0);
  useEffect(() => {
    const calc = () => {
      const l = fixe?.largeur ?? window.innerWidth;
      const h = fixe?.hauteur ?? window.innerHeight;
      setEchelle(Math.min(l / 1920, h / 1080));
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, [fixe?.largeur, fixe?.hauteur]);
  // Tant que l’échelle n’est pas calculée (avant l’hydratation), le CSS cale la toile lui-même :
  // l’écran de chargement s’affiche dès la première image, au lieu d’un fond bleu nuit uni.
  return (
    <div className="tele-fenetre bp-tele" ref={ref}>
      <div
        className="tele-toile"
        style={echelle ? { transform: `translate(${-960 * echelle}px, ${-540 * echelle}px) scale(${echelle})` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
