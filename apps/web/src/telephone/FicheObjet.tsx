"use client";

// Un objet, expliqué de la même façon partout : à la boutique, dans « Mes objets », avant le dé, quand on en gagne un.
// Fermée, la fiche dit à quoi il sert. Ouverte, elle dit aussi quand le jouer. Le dessin garde sa taille : rien ne saute.

import { useEffect, useRef, type ReactNode } from "react";
import type { IdObjet } from "@blink/shared";
import { Icone, Presence } from "../composants";
import { OBJET } from "../lib/libelles";
import { ImageObjet, vibrer } from "./commun";

export interface PropsFicheObjet {
  id: IdObjet;
  /** Dépliée : quand le jouer, et ce qu’on peut en faire. */
  ouverte?: boolean;
  /** Dans une liste où l’on en prend un seul : celui-ci a ma couleur et une coche. */
  choisi?: boolean;
  /** On touche la fiche : l’ouvrir, la refermer, la choisir. */
  surAppui: () => void;
  /** À droite du nom : un prix, « Épuisé »… */
  fin?: ReactNode;
  /** Pourquoi il ne se prend pas, ou ne se joue pas, en ce moment. */
  refus?: string | null;
  /** Le refus se lit aussi sur la fiche fermée. Faux quand l’écran l’a déjà dit une fois pour toutes. */
  refusVisible?: boolean;
  /** Nom complet pour les lecteurs d’écran (le prix, le refus). */
  etiquette?: string;
  desactivee?: boolean;
  /** Ce que l’on peut en faire, sous l’explication. */
  children?: ReactNode;
}

export function FicheObjet({ id, ouverte = false, choisi, surAppui, fin, refus = null, refusVisible = false, etiquette, desactivee, children }: PropsFicheObjet) {
  const o = OBJET[id];
  // Ouverte au bas de la liste, elle montre aussi son bouton.
  const fiche = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ouverte) fiche.current?.scrollIntoView({ block: "nearest" });
  }, [ouverte]);
  return (
    <article ref={fiche} className={`objet ${ouverte ? "objet--ouvert" : ""} ${choisi ? "objet--choisi" : ""} ${refus ? "objet--refuse" : ""}`}>
      <button
        type="button"
        className="objet__tete"
        aria-expanded={choisi === undefined ? ouverte : undefined}
        aria-pressed={choisi}
        aria-label={etiquette ?? `${o.nom}. ${o.effet}`}
        disabled={desactivee}
        onClick={() => {
          vibrer(10);
          surAppui();
        }}
      >
        <ImageObjet id={id} taille={60} />
        <b className="objet__nom">{o.nom}</b>
        {fin && <span className="objet__fin">{fin}</span>}
        <span className="objet__effet">{o.effet}</span>
        {refus && refusVisible && !ouverte && <strong className="objet__raison">{refus}</strong>}
        {choisi && <span className="objet__coche"><Icone nom="coche" taille={18} /></span>}
      </button>
      <Presence duree={160}>
        {ouverte && (
          <div className="objet__suite">
            <p><b>Quand le jouer{"\u00A0"}?</b> {o.quand}</p>
            {refus && <p className="objet__refus"><Icone nom="alerte" />{refus}</p>}
            {children}
          </div>
        )}
      </Presence>
    </article>
  );
}

/** Places dans le sac (`inventaire_max` du serveur). */
export const PLACES = 3;

/** « Ton sac : Bouclier. 2 places libres ». */
export function direSac(objets: readonly IdObjet[]): string {
  const libres = PLACES - objets.length;
  const s = libres > 1 ? "s" : "";
  return `Ton sac\u00A0: ${objets.length === 0 ? "vide" : objets.map((id) => OBJET[id].nom).join(", ")}. ${libres > 0 ? `${libres}\u00A0place${s} libre${s}` : "Plein"}`;
}

/** Amène à l’écran ce qui vient d’arriver : en glissant, ou d’un coup si le téléphone demande moins de mouvement. */
export const amener = (e: Element | null, block: ScrollLogicalPosition): void =>
  e?.scrollIntoView({ block, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

/** Les trois places du sac, à la boutique : pleines ou en pointillé. Ce qu’on achète y saute, et on le voit y sauter. */
export function Sac({ objets }: { objets: readonly IdObjet[] }) {
  const sac = useRef<HTMLSpanElement>(null);
  const avant = useRef(objets.length);
  useEffect(() => {
    if (objets.length > avant.current) amener(sac.current, "nearest");
    avant.current = objets.length;
  }, [objets.length]);
  return (
    <span ref={sac} className="sac" role="img" aria-label={direSac(objets)}>
      {Array.from({ length: PLACES }, (_, i) => (
        <span key={`${i}-${objets[i] ?? ""}`} className={`sac__place ${objets[i] ? "" : "sac__place--vide"}`}>{objets[i] && <ImageObjet id={objets[i]} taille={36} />}</span>
      ))}
    </span>
  );
}
