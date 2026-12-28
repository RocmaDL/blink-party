"use client";

// Lecture des extraits du blind test sur la Télé : un élément <audio> par URL, préchargé avant sa manche, lancé à
// l’heure du serveur (`debutA`) et recalé si la télé arrive en retard (rechargement, vue reçue tard).
// Un <audio> plutôt que Web Audio : pas besoin d’en-têtes CORS, et la lecture est permise après le premier geste
// sur la télé (celui qui débloque déjà les effets sonores, lib/son.ts). Le muet suit le réglage du Capitaine.

import { useEffect, useState } from "react";
import type { ExtraitBlindTest } from "@blink/shared";
import { abonnerSon, lireSonCoupe } from "../../lib/son";
import { abonnerFond } from "../../lib/sons";

const cache = new Map<string, HTMLAudioElement>();
const VOLUME = 0.9;
/** Part du volume gardée quand la voix off parle (à la révélation). */
const SOUS_VOIX = 0.3;

function element(url: string): HTMLAudioElement {
  let a = cache.get(url);
  if (!a) {
    a = new Audio();
    a.preload = "auto";
    a.src = url;
    a.volume = VOLUME;
    cache.set(url, a);
  }
  return a;
}

/** Commence à télécharger un extrait avant qu’il soit joué. */
export function precharger(url: string | null): void {
  if (!url || typeof window === "undefined") return;
  element(url).load();
}

/** Arrête tout et vide le cache (fin du mini-jeu). */
export function arreterTout(): void {
  for (const a of cache.values()) {
    a.pause();
    a.removeAttribute("src");
    a.load();
  }
  cache.clear();
}

export type EtatLecture = "attente" | "lecture" | "bloque" | "erreur" | "muet";

/**
 * Joue `extrait` à son heure et le laisse tourner tant qu’on le lui donne (la révélation se fait en musique). `null` l’arrête.
 * Il baisse pendant qu’une voix parle.
 */
export function useLecteurExtrait(extrait: ExtraitBlindTest | null, maintenant: () => number): EtatLecture {
  const [etat, setEtat] = useState<EtatLecture>("attente");
  const url = extrait?.url ?? null;
  const debutA = extrait?.debutA ?? 0;

  useEffect(() => {
    if (!url) return;
    const a = element(url);
    a.muted = lireSonCoupe();
    let minuteur: ReturnType<typeof setTimeout> | null = null;

    const lancer = () => {
      const retard = (maintenant() - debutA) / 1000;
      try {
        a.currentTime = Math.max(0, retard);
      } catch {
        // Métadonnées pas encore chargées : la lecture partira du début.
      }
      a.play().then(
        () => setEtat(lireSonCoupe() ? "muet" : "lecture"),
        (e: unknown) => setEtat(e instanceof DOMException && e.name === "NotAllowedError" ? "bloque" : "erreur"),
      );
    };
    const attente = debutA - maintenant();
    if (attente > 0) minuteur = setTimeout(lancer, attente);
    else lancer();

    const surErreur = () => setEtat("erreur");
    a.addEventListener("error", surErreur);
    const desabonner = abonnerSon(() => {
      a.muted = lireSonCoupe();
      setEtat((e) => (e === "lecture" || e === "muet" ? (a.muted ? "muet" : "lecture") : e));
    });

    const desabonnerFond = abonnerFond((baisse) => {
      a.volume = baisse ? VOLUME * SOUS_VOIX : VOLUME;
    });

    return () => {
      if (minuteur) clearTimeout(minuteur);
      a.removeEventListener("error", surErreur);
      desabonner();
      desabonnerFond();
      a.pause();
    };
  }, [url, debutA, maintenant]);

  return url ? etat : "attente";
}
