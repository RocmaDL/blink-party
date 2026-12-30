"use client";

import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from "react";
import type { Regard } from "../../da";
import { classes } from "../classes";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import { useSortie } from "../presence";
import type { JoueurAffiche } from "../types";

/** Tirée de plus que ça vers le bas, ou lancée plus vite que ça : elle se ferme. */
const COURSE_PX = 96;
const ELAN_PX_MS = 0.6;
const FOCALISABLES = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface PropsFeuille {
  /** Ce qu’elle demande, en quelques mots : « Quitter la partie ? ». */
  titre: ReactNode;
  /** Appelé par le voile, le geste vers le bas et la touche Échap. */
  fermer: () => void;
  children: ReactNode;
  /** L’astre qui dépasse au-dessus : la personne dont on parle, ou soi. */
  joueur?: JoueurAffiche;
  /** Où cet astre regarde. */
  regard?: Regard;
  /** `haute` : le contenu défile dessous, jusqu’en haut de l’écran. */
  variante?: "simple" | "haute";
}

/** La seule modale du téléphone : une feuille qui monte du bas, à refermer d’un geste. À poser dans `<Presence>`. */
export function Feuille({ titre, fermer, children, joueur, regard = "bas", variante = "simple" }: PropsFeuille) {
  const id = useId();
  const page = useRef<HTMLDivElement>(null);
  const voile = useRef<HTMLDivElement>(null);
  const geste = useRef<{ y: number; hauteur: number; points: [temps: number, y: number][] } | null>(null);
  const sort = useSortie();
  const fermerRef = useRef(fermer);
  useEffect(() => {
    fermerRef.current = fermer;
  }, [fermer]);

  useEffect(() => {
    const p = page.current;
    if (!p || sort) return;
    const origine = document.activeElement as HTMLElement | null;
    (p.querySelector<HTMLElement>("[data-focus-initial]") ?? p).focus({ preventScroll: true });
    const clavier = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        fermerRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const cibles = [...p.querySelectorAll<HTMLElement>(FOCALISABLES)];
      const premiere = cibles[0];
      const derniere = cibles[cibles.length - 1];
      if (!premiere || !derniere) return;
      const dehors = !p.contains(document.activeElement) || document.activeElement === p;
      if (e.shiftKey && (dehors || document.activeElement === premiere)) {
        e.preventDefault();
        derniere.focus();
      } else if (!e.shiftKey && (dehors || document.activeElement === derniere)) {
        e.preventDefault();
        premiere.focus();
      }
    };
    document.addEventListener("keydown", clavier);
    return () => {
      document.removeEventListener("keydown", clavier);
      origine?.focus?.({ preventScroll: true });
    };
  }, [sort]);

  // Le doigt tient la feuille : elle le suit vers le bas, l’écran se rallume derrière, puis elle se ferme ou remonte.
  const tirer = (e: PointerEvent<HTMLDivElement>) => {
    const p = page.current;
    if (!p || sort || !e.isPrimary) return;
    if (e.type === "pointerdown") {
      geste.current = { y: e.clientY, hauteur: p.offsetHeight, points: [[e.timeStamp, e.clientY]] };
      e.currentTarget.setPointerCapture(e.pointerId);
      p.dataset.tenue = "";
      return;
    }
    const g = geste.current;
    if (!g) return;
    const course = Math.max(0, e.clientY - g.y);
    if (e.type === "pointermove") {
      // L’élan se mesure sur le dernier dixième de seconde : un doigt posé longtemps, puis vif, ferme quand même.
      g.points = [...g.points.filter(([t]) => e.timeStamp - t < 100), [e.timeStamp, e.clientY]];
      p.style.transform = `translateY(${course}px)`;
      if (voile.current) voile.current.style.opacity = String(Math.max(0, 1 - course / g.hauteur));
      return;
    }
    const [t0, y0] = g.points[0] ?? [e.timeStamp, e.clientY];
    const elan = (e.clientY - y0) / Math.max(1, e.timeStamp - t0);
    geste.current = null;
    delete p.dataset.tenue;
    // Toujours : un style en ligne bloquerait la sortie.
    p.style.transform = "";
    if (voile.current) voile.current.style.opacity = "";
    if (e.type === "pointerup" && ((course > COURSE_PX && elan > -0.2) || (course > 24 && elan > ELAN_PX_MS))) fermer();
  };

  return (
    <div className={classes("bp-feuille", variante !== "simple" && `bp-feuille--${variante}`)}>
      <div ref={voile} className="bp-feuille__voile" onClick={sort ? undefined : fermer} />
      <div ref={page} className="bp-feuille__page" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        {joueur && <span className="bp-feuille__pion" aria-hidden="true"><PionJoueur joueur={joueur} taille={132} regard={regard} /></span>}
        <div className="bp-feuille__papier bp-papier">
          <div className="bp-feuille__poignee" onPointerDown={tirer} onPointerMove={tirer} onPointerUp={tirer} onPointerCancel={tirer}>
            <h2 className="bp-feuille__titre" id={id}>{titre}</h2>
          </div>
          <div className="bp-feuille__contenu">{children}</div>
        </div>
      </div>
    </div>
  );
}
