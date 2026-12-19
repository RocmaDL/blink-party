"use client";

import { useEffect } from "react";

/** Enregistre le service worker (page hors ligne seulement), uniquement en contexte sécurisé : jamais en HTTP sur IP locale. */
export function EnregistreurSW() {
  useEffect(() => {
    if (!window.isSecureContext || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/j" }).catch(() => {
      /* Sans service worker, le jeu fonctionne pareil : rien à signaler. */
    });
  }, []);
  return null;
}
