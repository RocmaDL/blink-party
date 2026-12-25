"use client";

// La feuille de la télé : le dessin en direct, ou repassé trait par trait. Ceux qui cherchent ont la même en petit au téléphone.
import { useEffect, useRef, type ReactNode } from "react";
import type { TraitDessine } from "@blink/shared";
import { Lecteur } from "./lecteur";
import type { TraitLocal } from "./logique";
import { lireTraits } from "./palette";
import { Toile } from "./toile";
import "./tele-trait.css";

interface PropsTeleFeuille {
  /** Le dessin en direct, tel que la vue l’envoie. */
  traits?: readonly TraitDessine[];
  /** Un dessin fini, à repasser en `dureeMs`. */
  reprise?: { traits: TraitLocal[]; dureeMs: number };
  /** Ce que montre le dessin, pour les lecteurs d’écran. */
  etiquette: string;
  /** Au milieu de la feuille blanche. */
  children?: ReactNode;
}

const VIDE: readonly TraitDessine[] = [];

export function TeleFeuille({ traits = VIDE, reprise, etiquette, children }: PropsTeleFeuille) {
  const fond = useRef<HTMLCanvasElement>(null);
  const pointe = useRef<HTMLCanvasElement>(null);
  const lecteur = useRef<Lecteur | null>(null);
  const premier = useRef(true);

  useEffect(() => {
    if (!fond.current || !pointe.current) return;
    const toile = new Toile(fond.current, pointe.current);
    const l = new Lecteur(toile);
    lecteur.current = l;
    premier.current = true;
    toile.dimensionner();
    // La télé est mise à l’échelle par une transformation : seule la fenêtre dit que la taille à l’écran a changé.
    const recaler = () => {
      if (toile.dimensionner()) l.repeindre();
    };
    window.addEventListener("resize", recaler);
    // L’échelle de la télé se pose juste après le premier rendu.
    const id = window.setTimeout(recaler, 300);
    return () => {
      window.removeEventListener("resize", recaler);
      window.clearTimeout(id);
      l.fermer();
    };
  }, []);

  useEffect(() => {
    if (reprise) lecteur.current?.rejouer(reprise.traits, reprise.dureeMs);
  }, [reprise]);

  useEffect(() => {
    if (reprise) return;
    lecteur.current?.suivre(lireTraits(traits), premier.current);
    premier.current = false;
  }, [traits, reprise]);

  return (
    <div className="tpt-feuille" role="img" aria-label={etiquette}>
      <canvas ref={fond} />
      <canvas ref={pointe} />
      {children && <div className="tpt-feuille__milieu">{children}</div>}
    </div>
  );
}
