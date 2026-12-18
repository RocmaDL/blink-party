import { useEffect } from "react";

export interface RessourceJetable {
  dispose: () => void;
}

type NettoyeurCache = () => void;

const nettoyeursCaches = new Set<NettoyeurCache>();
let nbMontagesActifs = 0;
let minuteurLiberation: ReturnType<typeof setTimeout> | null = null;

/** Enregistre une fonction de nettoyage de cache global à exécuter au démontage final du plateau. */
export function enregistrerNettoyageCache(fn: NettoyeurCache): void {
  nettoyeursCaches.add(fn);
}

/**
 * Acquiert un bail sur les caches Three.js partagés du plateau.
 * En cas de démontage définitif (hors remount immédiat de React Strict Mode),
 * libère toutes les géométries, matériaux et CanvasTexture en cache.
 */
export function acquerirRessourcesPlateau(): () => void {
  nbMontagesActifs += 1;
  if (minuteurLiberation !== null) {
    clearTimeout(minuteurLiberation);
    minuteurLiberation = null;
  }

  let libere = false;
  return () => {
    if (libere) return;
    libere = true;
    nbMontagesActifs = Math.max(0, nbMontagesActifs - 1);
    if (nbMontagesActifs === 0 && minuteurLiberation === null) {
      minuteurLiberation = setTimeout(() => {
        minuteurLiberation = null;
        if (nbMontagesActifs === 0) {
          for (const nettoyer of nettoyeursCaches) {
            nettoyer();
          }
        }
      }, 60);
    }
  };
}

const minuteursLocaux = new WeakMap<object, ReturnType<typeof setTimeout>>();

/**
 * Libère proprement les ressources Three.js locales (BufferGeometry / Material)
 * lors du démontage ou du recalcul de `useMemo`, tout en résistant au double montage Strict Mode.
 */
export function useAutoDispose(liste: ReadonlyArray<RessourceJetable | null | undefined>): void {
  useEffect(() => {
    const existant = minuteursLocaux.get(liste);
    if (existant !== undefined) {
      clearTimeout(existant);
      minuteursLocaux.delete(liste);
    }

    return () => {
      const id = setTimeout(() => {
        minuteursLocaux.delete(liste);
        for (const item of liste) {
          item?.dispose();
        }
      }, 60);
      minuteursLocaux.set(liste, id);
    };
  }, [liste]);
}
