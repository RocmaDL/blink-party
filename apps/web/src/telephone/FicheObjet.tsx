"use client";

// Un objet, expliqué de la même façon partout : à la boutique, dans « Mes objets », avant le dé, quand on en gagne un.
// Fermée, la fiche dit à quoi il sert. Ouverte, elle le montre en grand et dit quand le jouer.

import type { ReactNode } from "react";
import type { IdObjet } from "@blink/shared";
import { Icone } from "../composants";
import { OBJET } from "../lib/libelles";
import { ImageObjet, vibrer } from "./commun";

export interface PropsFicheObjet {
  id: IdObjet;
  ouverte: boolean;
  /** On touche la fiche : l’ouvrir, ou la refermer. */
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

export function FicheObjet({ id, ouverte, surAppui, fin, refus = null, refusVisible = false, etiquette, desactivee, children }: PropsFicheObjet) {
  const o = OBJET[id];
  return (
    <article className={`objet ${ouverte ? "objet--ouvert" : ""} ${refus ? "objet--refuse" : ""}`}>
      <button
        type="button"
        className="objet__tete"
        aria-expanded={ouverte}
        aria-label={etiquette ?? `${o.nom}. ${o.effet}`}
        disabled={desactivee}
        onClick={() => {
          vibrer(10);
          surAppui();
        }}
      >
        <span className="objet__image" aria-hidden="true"><ImageObjet id={id} /></span>
        <span className="objet__texte">
          <b>{o.nom}</b>
          <span>{o.effet}</span>
          {refus && refusVisible && !ouverte && <strong>{refus}</strong>}
        </span>
        <span className="objet__fin">{fin}<Icone nom={ouverte ? "haut" : "bas"} taille={20} /></span>
      </button>
      {ouverte && (
        <div className="objet__suite">
          <p className="objet__quand"><b>Quand le jouer{"\u00A0"}?</b> {o.quand}</p>
          {refus && <p className="objet__refus"><Icone nom="alerte" />{refus}</p>}
          {children}
        </div>
      )}
    </article>
  );
}

/** Les trois places du sac : pleines ou vides, la couleur ne le dit jamais seule. */
export function Sac({ objets }: { objets: readonly IdObjet[] }) {
  return (
    <div className="sac" role="img" aria-label={`Ton sac\u00A0: ${objets.length === 0 ? "vide" : objets.map((id) => OBJET[id].nom).join(", ")}. ${PLACES - objets.length > 0 ? `${PLACES - objets.length}\u00A0place${PLACES - objets.length > 1 ? "s" : ""} libre${PLACES - objets.length > 1 ? "s" : ""}` : "Plein"}`}>
      {Array.from({ length: PLACES }, (_, i) => (
        <span key={i} className={`sac__place ${objets[i] ? "" : "sac__place--vide"}`}>{objets[i] && <ImageObjet id={objets[i]} />}</span>
      ))}
    </div>
  );
}

/** Places dans le sac (`inventaire_max` du serveur). */
export const PLACES = 3;
