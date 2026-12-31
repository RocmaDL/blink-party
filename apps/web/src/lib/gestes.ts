// Les moments où un navigateur accepte de rendre le son. Chrome se contente du doigt qui se pose ; Safari attend qu’il se relève, et ne
// compte que certains événements. On les écoute tous : le premier qui convient suffit, les autres ne coûtent rien.
const GESTES = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;

/** Appelle `faire` à chaque geste sur la page. Rend de quoi s’arrêter. */
export function surGeste(faire: (e: Event) => void): () => void {
  GESTES.forEach((g) => window.addEventListener(g, faire, { passive: true }));
  return () => GESTES.forEach((g) => window.removeEventListener(g, faire));
}

/** Un appui complet : le seul que tous les navigateurs acceptent, au doigt comme à la souris. */
export const estAppui = (e: Event): boolean => e.type === "click" || e.type === "keydown";
