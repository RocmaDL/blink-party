"use client";

// Garde l’écran du téléphone allumé : API Wake Lock si elle existe (HTTPS ou localhost seulement),
// sinon repli NoSleep : une vidéo muette en boucle, fabriquée à partir d’un canvas (marche en HTTP).

import { useEffect } from "react";

interface Verrou {
  release: () => Promise<void>;
}
type NavigateurWakeLock = Navigator & { wakeLock?: { request: (type: "screen") => Promise<Verrou> } };

export function useEcranAllume(actif: boolean): void {
  useEffect(() => {
    if (!actif) return;
    let arrete = false;
    let verrou: Verrou | null = null;
    let video: HTMLVideoElement | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let repliDemarre = false;
    let peindre: ReturnType<typeof setInterval> | undefined;

    const nav = navigator as NavigateurWakeLock;

    const demanderVerrou = async () => {
      if (!nav.wakeLock) return false;
      try {
        const obtenu = await nav.wakeLock.request("screen");
        if (arrete) {
          // Démonté pendant la demande : on libère aussitôt le verrou obtenu.
          void obtenu.release().catch(() => undefined);
          return false;
        }
        verrou = obtenu;
        return true;
      } catch {
        return false;
      }
    };

    const demarrerRepli = () => {
      if (repliDemarre || arrete) return;
      try {
        canvas = document.createElement("canvas");
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext("2d");
        ctx?.fillRect(0, 0, 16, 16);
        const flux = canvas.captureStream?.(1);
        if (!flux) return;
        video = document.createElement("video");
        video.setAttribute("playsinline", "");
        video.setAttribute("muted", "");
        video.muted = true;
        video.loop = true;
        video.srcObject = flux;
        Object.assign(video.style, { position: "fixed", width: "1px", height: "1px", opacity: "0", pointerEvents: "none", left: "0", top: "0" });
        document.body.appendChild(video);
        // Peindre une image de temps en temps pour que le flux continue.
        peindre = setInterval(() => {
          if (!ctx) return;
          ctx.fillStyle = Math.random() > 0.5 ? "#0E1652" : "#0E1653";
          ctx.fillRect(0, 0, 16, 16);
        }, 1000);
        void video.play().then(() => {
          repliDemarre = true;
        }).catch(() => {
          /* refusé sans geste : on réessaiera au prochain toucher */
        });
      } catch {
        /* pas de repli possible */
      }
    };

    const auToucher = () => {
      if (!verrou && !repliDemarre) demarrerRepli();
      else if (video && video.paused) void video.play().catch(() => undefined);
    };

    const auRetour = () => {
      if (document.visibilityState === "visible") {
        void demanderVerrou().then((ok) => {
          if (!ok) auToucher();
        });
      }
    };

    void demanderVerrou().then((ok) => {
      if (!ok && !arrete) demarrerRepli();
    });
    document.addEventListener("visibilitychange", auRetour);
    window.addEventListener("pointerdown", auToucher, { passive: true });

    return () => {
      arrete = true;
      if (peindre !== undefined) clearInterval(peindre);
      document.removeEventListener("visibilitychange", auRetour);
      window.removeEventListener("pointerdown", auToucher);
      void verrou?.release().catch(() => undefined);
      if (video) {
        video.pause();
        video.srcObject = null;
        video.remove();
      }
    };
  }, [actif]);
}
