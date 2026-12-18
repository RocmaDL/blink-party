import { useEffect, useState } from "react";

/**
 * Détecte la préférence système `prefers-reduced-motion: reduce`
 * et s’abonne aux changements en direct.
 */
export function useReducedMotion(): boolean {
  const [reduit, setReduit] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduit(media.matches);

    const ecouteur = (evt: MediaQueryListEvent) => {
      setReduit(evt.matches);
    };
    media.addEventListener("change", ecouteur);
    return () => media.removeEventListener("change", ecouteur);
  }, []);

  return reduit;
}
