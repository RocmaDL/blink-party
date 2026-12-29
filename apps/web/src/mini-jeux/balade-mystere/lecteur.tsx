"use client";

// Le lecteur YouTube de la « Balade ministère » : une balade filmée, plein écran, sans contrôles.

import { useCallback, useEffect, useMemo, useRef } from "react";

/** Sans image nouvelle depuis ce délai, la vidéo est considérée comme arrêtée (le lecteur donne sa position 1 à 4 fois par seconde). */
const SILENCE_MS = 4000;

/** Message du lecteur intégré (`enablejsapi=1`) : son état, sa position, une erreur. */
interface MessageLecteur {
  event?: string;
  info?: { playerState?: number; currentTime?: number } | number | null;
}

/** Volume de la balade, de 0 à 100. */
const VOLUME = 70;

/** Depuis quand la vidéo `id` avance sans arrêt (heure du serveur) ; `null` si elle n’avance pas. */
export interface LectureBalade {
  id: string;
  litDepuis: number | null;
}

/**
 * Balade filmée, lue sans contrôles ni clavier, recadrée (agrandie de 20 %) pour cacher le logo que le lecteur affiche
 * sur ses bords. Elle se lance pendant la révélation précédente, cachée et muette : au lever du rideau, le bouton pause
 * et le titre que YouTube montre à chaque démarrage ont disparu (voir `balade-rideau.ts`).
 *
 * La lecture démarre en muet, seul mode toujours autorisé. Le son est rétabli tout de suite, volume à zéro : si le
 * navigateur le refuse, la vidéo s’arrête sous le rideau et repart muette. Le volume monte à l’ouverture.
 */
export function LecteurBalade({ id, debut, son, ouverte, coupe, maintenant, surLecture }: { id: string; debut: number; son: boolean; ouverte: boolean; coupe: boolean; maintenant: () => number; surLecture: (l: LectureBalade) => void }) {
  const cadre = useRef<HTMLIFrameElement>(null);
  const src = useMemo(() => {
    const p = new URLSearchParams({
      start: String(debut),
      autoplay: "1",
      mute: "1",
      controls: "0",
      disablekb: "1",
      fs: "0",
      iv_load_policy: "3",
      rel: "0",
      playsinline: "1",
      enablejsapi: "1",
    });
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${p.toString()}`;
  }, [id, debut]);

  const commander = useCallback((func: string, args: unknown[] = []) => {
    cadre.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  }, []);

  /** Rideau levé et son permis par le Capitaine ? Lu au démarrage de la vidéo, qui peut arriver après (réseau lent, télé rechargée). */
  const volume = son && ouverte && !coupe ? VOLUME : 0;
  const voulu = useRef(volume);
  useEffect(() => {
    voulu.current = volume;
    commander("setVolume", [volume]);
  }, [volume, commander]);

  /**
   * La vidéo avance-t-elle vraiment ? Une page intégrée qui ne se charge pas ne prévient pas : réseau coupé, vidéo
   * retirée, lecture refusée, tout finit en cadre noir. On n’affiche donc la vidéo que tant que le lecteur donne signe de vie.
   */
  useEffect(() => {
    let etat = -1;
    let position: number | null = null;
    let dernierSigne: number | null = null;
    let vivait = false;
    let sonDemande = false;
    // Les sous-titres se rallument au début de la lecture, et les réglages d’adresse n’y font rien : on retire le module.
    const sansSousTitres = () => {
      commander("unloadModule", ["captions"]);
      commander("setOption", ["captions", "track", {}]);
    };
    const surMessage = (e: MessageEvent) => {
      if (e.source !== cadre.current?.contentWindow || typeof e.data !== "string") return;
      let m: MessageLecteur;
      try {
        m = JSON.parse(e.data) as MessageLecteur;
      } catch {
        return;
      }
      if (m.event === "onError") dernierSigne = null;
      if (!m.info || typeof m.info !== "object") return;
      if (typeof m.info.playerState === "number" && m.info.playerState !== etat) {
        etat = m.info.playerState;
        if (etat === 1) {
          sansSousTitres();
          if (son && !sonDemande) {
            sonDemande = true;
            commander("setVolume", [voulu.current]);
            commander("unMute");
          }
        } else if (etat === 2) {
          // Arrêtée : le navigateur refuse le son. Une balade muette vaut mieux qu’une image fixe.
          commander("mute");
          commander("playVideo");
        }
      }
      if (typeof m.info.currentTime !== "number" || m.info.currentTime === position) return;
      if (position !== null && etat === 1) dernierSigne = performance.now();
      position = m.info.currentTime;
    };
    window.addEventListener("message", surMessage);
    const minuteur = window.setInterval(() => {
      // Le lecteur ne parle qu’à qui s’annonce, et seulement une fois prêt : on s’annonce jusqu’au premier message.
      if (position === null) cadre.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
      const vit = dernierSigne !== null && performance.now() - dernierSigne < SILENCE_MS;
      if (vit === vivait) return;
      vivait = vit;
      surLecture({ id, litDepuis: vit ? maintenant() : null });
    }, 250);
    return () => {
      window.removeEventListener("message", surMessage);
      window.clearInterval(minuteur);
    };
  }, [id, son, commander, maintenant, surLecture]);

  return (
    <iframe
      ref={cadre}
      src={src}
      title="Balade filmée"
      allow="autoplay; encrypted-media"
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
