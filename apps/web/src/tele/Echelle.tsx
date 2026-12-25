"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cadrerTele, type CadreTele } from "@/lib/cadre-tele";

/** Canevas 1920 × 1080 (DESIGN.md) mis à l’échelle de la fenêtre : toutes les tailles de la DA restent exactes. */
export function Echelle({ children, fixe }: { children: ReactNode; fixe?: { largeur: number; hauteur: number } }) {
  const ref = useRef<HTMLDivElement>(null);
  const [cadre, setCadre] = useState<CadreTele | null>(null);
  useEffect(() => {
    const calc = () => {
      const l = fixe?.largeur ?? window.innerWidth;
      const h = fixe?.hauteur ?? window.innerHeight;
      setCadre(cadrerTele(l, h));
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
        style={cadre ? { left: 0, top: 0, transform: `translate(${cadre.x}px, ${cadre.y}px) scale(${cadre.echelle})` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
