"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const Sortie = createContext(false);

/** Vrai pendant qu’un élément joue sa sortie : il ne répond plus, il ne prend plus le focus, il rend la musique. */
export const useSortie = () => useContext(Sortie);

/**
 * Garde ce qu’il contient à l’écran le temps de sa sortie. Sans lui, une feuille ou une annonce disparaît d’un coup :
 * React retire l’élément avant que son animation parte. Pendant la sortie, `[data-sortie]` entoure le contenu.
 * Le minuteur décide, pas `animationend` : l’événement ne vient pas toujours (onglet caché, mouvement réduit).
 */
export function Presence({ children, duree = 260 }: { children: ReactNode; duree?: number }) {
  const la = children !== null && children !== undefined && children !== false;
  const [dernier, setDernier] = useState<ReactNode>(null);
  if (la && dernier !== children) setDernier(children);
  const sort = !la && dernier !== null;
  useEffect(() => {
    if (!sort) return;
    const t = setTimeout(() => setDernier(null), duree);
    return () => clearTimeout(t);
  }, [sort, duree]);
  if (!la && !sort) return null;
  return (
    <Sortie.Provider value={sort}>
      <div className="bp-presence" data-sortie={sort ? "" : undefined} inert={sort}>{la ? children : dernier}</div>
    </Sortie.Provider>
  );
}
