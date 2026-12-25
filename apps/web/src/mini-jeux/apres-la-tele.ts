"use client";

// Un résultat se joue d’abord à la télé, puis se lit sur le téléphone : sans ce délai, le téléphone gâche la surprise.
import { useEffect, useState } from "react";

/** Faux, puis vrai au bout de `ms`. Rendu sans navigateur (essais des écrans) : vrai tout de suite, c’est l’écran final. */
export function useApresLaTele(ms: number): boolean {
  const [pret, setPret] = useState(() => typeof window === "undefined");
  useEffect(() => {
    const id = window.setTimeout(() => setPret(true), ms);
    return () => window.clearTimeout(id);
  }, [ms]);
  return pret;
}
