"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";

/** En dessous, ce n’est pas un clavier mais une barre du navigateur qui bouge. */
const CLAVIER_MIN_PX = 140;

/**
 * Le clavier du téléphone recouvre la page sans la rétrécir (iPhone, et Chrome Android). Tant qu’un champ est actif,
 * l’écran se réduit à ce qui reste visible : le bouton « Envoyer » reste au-dessus des touches. Les barres du
 * navigateur, elles, ne changent jamais la hauteur de l’écran (`100svh`, telephone.css).
 */
export function useClavier(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const vue = window.visualViewport;
    if (!vue) return;
    let couvert = 0;
    const mesurer = () => {
      const el = ref.current;
      if (!el) return;
      const champ = document.activeElement?.matches("input, textarea") ?? false;
      const pleine = el.offsetHeight + couvert;
      const cache = champ && Math.abs(vue.scale - 1) < 0.05 ? Math.round(pleine - vue.height) : 0;
      const suivant = cache >= CLAVIER_MIN_PX ? cache : 0;
      if (suivant === couvert) return;
      couvert = suivant;
      el.style.setProperty("--clavier", `${couvert}px`);
      // Safari a pu faire glisser la page pour montrer le champ : l’écran réduit tient déjà en entier.
      if (couvert) window.scrollTo(0, 0);
    };
    vue.addEventListener("resize", mesurer);
    document.addEventListener("focusout", mesurer);
    return () => {
      vue.removeEventListener("resize", mesurer);
      document.removeEventListener("focusout", mesurer);
    };
  }, [ref]);
}

/** Les images d’objets (10 Ko chacune) arrivent pendant le lobby : la boutique et le choix avant le dé s’affichent d’un coup. */
export function usePrechargerObjets(ids: readonly string[]): void {
  useEffect(() => {
    for (const id of ids) new Image().src = `/objets/${id}.webp`;
  }, [ids]);
}

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;

function abonnerReseau(cb: () => void): () => void {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/**
 * Vrai si le téléphone n’a plus aucun réseau (Wi-Fi perdu, mode avion). Le navigateur le sait tout de suite, alors que
 * la connexion au jeu peut mettre de longues secondes à se déclarer rompue. Sur la machine de développement, le jeu
 * répond même sans réseau : on n’en tient pas compte.
 */
export function useHorsReseau(): boolean {
  return useSyncExternalStore(abonnerReseau, () => !navigator.onLine && !LOCAL.test(window.location.hostname), () => false);
}
