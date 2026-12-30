"use client";

// Branche les gestes d’une carte (gestes-carte.ts) sur un élément de la page : doigts, souris, molette, pavé tactile, boutons.
// La vue vit hors de React : `surVue` est appelé une fois par image au plus, à l’appelant de déplacer son dessin.
//
// Le cadre doit porter `touch-action: none` et `overflow: hidden` dans sa feuille de style.

import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import { borner, facteurMolette, GestesCarte, interpoler, kEntiere, zoomerAutour, type CadreCarte, type PointCarte, type VueCarte } from "./gestes-carte";

export interface OptionsGestesCarte {
  /** Taille de la carte, dans ses unités. */
  carteL: number;
  carteH: number;
  /** Limites du zoom pour ce cadre ; par défaut, de la carte entière à 40 fois plus près. */
  limites?: (cadre: { largeur: number; hauteur: number }) => { kMin: number; kMax: number };
  /** Vue de départ, dès que la taille du cadre est connue. */
  depart: (cadre: CadreCarte) => VueCarte;
  /** La carte doit se dessiner ainsi. `calme` : plus aucun geste ni mouvement en cours. */
  surVue: (vue: VueCarte, cadre: CadreCarte, calme: boolean) => void;
  /** Appui bref, en unités de la carte. */
  surAppui?: (p: PointCarte) => void;
  /** Double appui : la carte zoome d’elle-même ; ici, de quoi défaire l’appui qui l’a précédé. */
  surDouble?: () => void;
  /** Premier geste de zoom ou de déplacement réussi, puis chaque suivant. */
  surGeste?: (genre: "zoom" | "glissement") => void;
}

export interface CommandesCarte {
  /** Zoome depuis le milieu du cadre (boutons « + » et « − »). */
  zoomer: (facteur: number) => void;
  /** Va à cette vue ; durée 0 : tout de suite. */
  aller: (cible: (cadre: CadreCarte) => VueCarte, dureeMs?: number) => void;
}

const DUREE_ZOOM_MS = 220;
/** Une seconde après le lâcher, l’élan n’a plus que 2 % de sa vitesse. */
const FREIN_MS = 250;

export function useGestesCarte(ref: RefObject<HTMLElement | null>, options: OptionsGestesCarte): CommandesCarte {
  const opt = useRef(options);
  useEffect(() => {
    opt.current = options;
  });
  const commandes = useRef<CommandesCarte | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const gestes = new GestesCarte();
    const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cadre: CadreCarte | null = null;
    let vue: VueCarte = { k: 1, x: 0, y: 0 };
    /** Ce que la carte vise, tant qu’aucun geste ne l’a déplacée : un cadre redimensionné la vise à nouveau. */
    let visee: ((c: CadreCarte) => VueCarte) | null = (c) => opt.current.depart(c);
    let image = 0;
    let mouvement = 0;

    const dessiner = (): void => {
      if (image) return;
      image = requestAnimationFrame(() => {
        image = 0;
        if (cadre) opt.current.surVue(vue, cadre, gestes.nombre === 0 && mouvement === 0);
      });
    };
    const poser = (v: VueCarte): void => {
      vue = v;
      dessiner();
    };
    const figer = (): void => {
      cancelAnimationFrame(mouvement);
      mouvement = 0;
    };
    /** `pas(ms écoulées)` rend la vue suivante, ou `null` quand c’est fini. */
    const animer = (pas: (ms: number) => VueCarte | null): void => {
      figer();
      const debut = performance.now();
      const suite = (t: number): void => {
        const v = pas(Math.max(0, t - debut));
        mouvement = v ? requestAnimationFrame(suite) : 0;
        poser(v ?? vue);
      };
      mouvement = requestAnimationFrame(suite);
    };
    const aller = (cible: VueCarte, dureeMs: number): void => {
      if (!doux || dureeMs <= 0) {
        figer();
        return poser(cible);
      }
      const depart = vue;
      let finie = false;
      animer((ms) => {
        if (finie) return null;
        const t = Math.min(1, ms / dureeMs);
        finie = t >= 1;
        return interpoler(depart, cible, 1 - (1 - t) ** 3);
      });
    };

    const surGeste = (genre: "zoom" | "glissement"): void => {
      visee = null;
      opt.current.surGeste?.(genre);
    };

    const mesurer = (): void => {
      const { clientWidth: largeur, clientHeight: hauteur } = el;
      if (largeur === 0 || hauteur === 0) return;
      const { carteL, carteH } = opt.current;
      const kMin = kEntiere({ largeur, hauteur, carteL, carteH });
      const nouveau: CadreCarte = { largeur, hauteur, carteL, carteH, ...(opt.current.limites?.({ largeur, hauteur }) ?? { kMin, kMax: kMin * 40 }) };
      // Cadre redimensionné (bandeau, rotation) après un geste : le milieu reste au milieu.
      const v = visee ? visee(nouveau) : { k: vue.k, x: vue.x + (largeur - (cadre?.largeur ?? largeur)) / 2, y: vue.y + (hauteur - (cadre?.hauteur ?? hauteur)) / 2 };
      cadre = nouveau;
      gestes.vider();
      figer();
      poser(borner(v, nouveau));
    };

    const point = (e: { clientX: number; clientY: number }): PointCarte => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left - el.clientLeft, y: e.clientY - r.top - el.clientTop };
    };
    const surBas = (e: PointerEvent): void => {
      if (!cadre || (e.pointerType === "mouse" && e.button !== 0)) return;
      // Premier doigt d’un nouveau contact : ceux qui restaient sont des fantômes.
      if (e.isPrimary) gestes.vider();
      figer();
      gestes.appuyer(e.pointerId, point(e), e.timeStamp, vue);
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Doigt déjà levé : la capture n’a plus d’objet.
      }
    };
    const surMouvement = (e: PointerEvent): void => {
      const v = cadre && gestes.deplacer(e.pointerId, point(e), e.timeStamp, vue, cadre);
      if (!v) return;
      surGeste(gestes.nombre > 1 ? "zoom" : "glissement");
      poser(v);
    };
    const surHaut = (e: PointerEvent): void => {
      if (!cadre) return;
      const c = cadre;
      const effet = gestes.relever(e.pointerId, point(e), e.timeStamp, vue);
      dessiner(); // le geste est fini : le dessin peut se refaire au propre
      if (effet?.genre === "appui") opt.current.surAppui?.({ x: (effet.x - vue.x) / vue.k, y: (effet.y - vue.y) / vue.k });
      else if (effet?.genre === "double") {
        opt.current.surDouble?.();
        surGeste("zoom");
        aller(zoomerAutour(vue, 2.5, effet, c), DUREE_ZOOM_MS);
      } else if (effet?.genre === "elan" && doux) {
        const { x, y } = vue;
        animer((ms) => {
          const chemin = FREIN_MS * (1 - Math.exp(-ms / FREIN_MS));
          return ms > FREIN_MS * 4 ? null : borner({ k: vue.k, x: x + effet.vx * chemin, y: y + effet.vy * chemin }, c);
        });
      }
    };
    const surPerte = (e: PointerEvent): void => {
      gestes.annuler(e.pointerId, vue);
      dessiner();
    };
    const surMolette = (e: WheelEvent): void => {
      e.preventDefault();
      if (!cadre) return;
      figer();
      surGeste("zoom");
      poser(zoomerAutour(vue, facteurMolette(e.deltaY, e.deltaMode, e.ctrlKey), point(e), cadre));
    };
    // iOS zoome la page entière malgré `touch-action` : on lui retire le geste.
    const retenir = (e: Event): void => {
      if (e.cancelable) e.preventDefault();
    };

    const actif = { passive: false } as const;
    el.addEventListener("pointerdown", surBas);
    el.addEventListener("pointermove", surMouvement);
    el.addEventListener("pointerup", surHaut);
    el.addEventListener("pointercancel", surPerte);
    el.addEventListener("lostpointercapture", surPerte); // après « pointerup », le doigt est déjà oublié : sans effet
    el.addEventListener("wheel", surMolette, actif);
    el.addEventListener("touchmove", retenir, actif);
    el.addEventListener("gesturestart", retenir, actif);
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(el);
    mesurer();

    commandes.current = {
      zoomer: (facteur) => {
        if (!cadre) return;
        surGeste("zoom");
        aller(zoomerAutour(vue, facteur, { x: cadre.largeur / 2, y: cadre.hauteur / 2 }, cadre), DUREE_ZOOM_MS);
      },
      aller: (cible, dureeMs = 0) => {
        visee = cible;
        if (cadre) aller(borner(cible(cadre), cadre), dureeMs);
      },
    };
    return () => {
      commandes.current = null;
      observateur.disconnect();
      figer();
      cancelAnimationFrame(image);
      el.removeEventListener("pointerdown", surBas);
      el.removeEventListener("pointermove", surMouvement);
      el.removeEventListener("pointerup", surHaut);
      el.removeEventListener("pointercancel", surPerte);
      el.removeEventListener("lostpointercapture", surPerte);
      el.removeEventListener("wheel", surMolette);
      el.removeEventListener("touchmove", retenir);
      el.removeEventListener("gesturestart", retenir);
    };
  }, [ref]);

  const zoomer = useCallback<CommandesCarte["zoomer"]>((f) => commandes.current?.zoomer(f), []);
  const aller = useCallback<CommandesCarte["aller"]>((c, d) => commandes.current?.aller(c, d), []);
  return useMemo(() => ({ zoomer, aller }), [zoomer, aller]);
}
