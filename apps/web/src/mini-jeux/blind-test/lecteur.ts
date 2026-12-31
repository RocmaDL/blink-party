"use client";

// Lecture des extraits du blind test sur la Télé : deux lecteurs <audio> gardés toute la partie (lib/platines.ts), l’un joue pendant que
// l’autre charge la manche suivante ; lancé à l’heure du serveur (`debutA`) et recalé si la télé arrive en retard (rechargement, vue reçue tard).
// Un <audio> plutôt que Web Audio : pas besoin d’en-têtes CORS, et la lecture est permise après le premier geste
// sur la télé (celui qui débloque déjà les effets sonores, lib/son.ts). Le muet suit le réglage du Capitaine.

import { useEffect, useState } from "react";
import type { ExtraitBlindTest } from "@blink/shared";
import { surGeste } from "../../lib/gestes";
import { platinesExtraits } from "../../lib/platines";
import { abonnerSon, lireSonCoupe } from "../../lib/son";
import { abonnerFond } from "../../lib/sons";

const VOLUME = 0.9;
/** Part du volume gardée quand la voix off parle (à la révélation). */
const SOUS_VOIX = 0.3;

/** Commence à télécharger un extrait avant qu’il soit joué. */
export function precharger(url: string | null): void {
  if (!url || typeof window === "undefined") return;
  platinesExtraits().preparer(url);
}

/** Arrête tout et vide les lecteurs (fin du mini-jeu). */
export function arreterTout(): void {
  platinesExtraits().toutVider();
}

export type EtatLecture = "attente" | "lecture" | "bloque" | "erreur" | "muet";

/**
 * Joue `extrait` à son heure et le laisse tourner tant qu’on le lui donne (la révélation se fait en musique). `null` l’arrête.
 * Il baisse pendant qu’une voix parle. Refusé par le navigateur, il repart au premier geste sur la télé.
 */
export function useLecteurExtrait(extrait: ExtraitBlindTest | null, maintenant: () => number): EtatLecture {
  const url = extrait?.url ?? null;
  // Rangé avec son extrait : la panne de l’un ne se lit pas sur le suivant, dont elle dévoilerait tous les indices.
  const [suivi, setSuivi] = useState<{ url: string | null; etat: EtatLecture }>({ url: null, etat: "attente" });
  const debutA = extrait?.debutA ?? 0;

  useEffect(() => {
    if (!url) return;
    const a = platinesExtraits().prendre(url);
    a.loop = true; // quelqu’un écrivait encore : la réponse peut dépasser les 30 s de l’extrait
    a.muted = lireSonCoupe();
    let minuteur: ReturnType<typeof setTimeout> | null = null;
    // Arrêter un extrait encore en chargement fait échouer sa lecture : ce n’est pas une panne.
    let fini = false;
    const setEtat = (etat: EtatLecture) => {
      if (!fini) setSuivi({ url, etat });
    };
    let oublierGeste = (): void => undefined;

    const lancer = () => {
      const retard = (maintenant() - debutA) / 1000;
      try {
        a.currentTime = Math.max(0, retard);
      } catch {
        // Métadonnées pas encore chargées : la lecture partira du début.
      }
      a.play().then(
        () => setEtat(lireSonCoupe() ? "muet" : "lecture"),
        (e: unknown) => {
          const bloque = e instanceof DOMException && e.name === "NotAllowedError";
          setEtat(bloque ? "bloque" : "erreur");
          if (!bloque || fini) return;
          oublierGeste();
          oublierGeste = surGeste(() => {
            oublierGeste();
            lancer();
          });
        },
      );
    };
    const attente = debutA - maintenant();
    if (attente > 0) minuteur = setTimeout(lancer, attente);
    else lancer();

    const surErreur = () => setEtat("erreur");
    a.addEventListener("error", surErreur);
    const desabonner = abonnerSon(() => {
      a.muted = lireSonCoupe();
      setSuivi((s) => (s.url === url && (s.etat === "lecture" || s.etat === "muet") ? { url, etat: a.muted ? "muet" : "lecture" } : s));
    });

    const desabonnerFond = abonnerFond((baisse) => {
      a.volume = baisse ? VOLUME * SOUS_VOIX : VOLUME;
    });

    return () => {
      fini = true;
      oublierGeste();
      if (minuteur) clearTimeout(minuteur);
      a.removeEventListener("error", surErreur);
      desabonner();
      desabonnerFond();
      a.pause();
    };
  }, [url, debutA, maintenant]);

  return url !== null && suivi.url === url ? suivi.etat : "attente";
}
