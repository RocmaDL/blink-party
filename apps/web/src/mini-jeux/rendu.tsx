"use client";

// Manifeste de rendu d’un mini-jeu : pour chaque surface (télé, téléphone), un type d’hôte.
//   react  : un composant React, chargé en différé (`import()`), au premier affichage du jeu.
//   iframe : une page HTML dans une iframe isolée (HTML, canvas, Godot…), protocole `blink-hote/1`.
// `modulePourManifeste` fabrique le `ModuleMiniJeu` (`{ Tele, Telephone }`) que le reste du site sait déjà monter :
// ni `MiniJeuTele.tsx` ni `EcranTelephone.tsx` n’ont besoin de connaître le type de rendu.

import { Component, Suspense, lazy, type ComponentType, type ReactNode } from "react";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone, RenduDeclare } from "./types";
import { composantsIframe, type ConfigIframe } from "./hotes/HoteIframe";

export type DeclarationRenduTele = { type: "react"; charger: () => Promise<{ default: ComponentType<PropsMiniJeuTele> }> } | ({ type: "iframe" } & ConfigIframe);
export type DeclarationRenduTelephone = { type: "react"; charger: () => Promise<{ default: ComponentType<PropsMiniJeuTelephone> }> } | ({ type: "iframe" } & ConfigIframe);

export interface ManifesteRendu {
  tele: DeclarationRenduTele;
  telephone: DeclarationRenduTelephone;
}

/** Fabrique d’un rendu React différé à partir du module qui exporte `{ Tele, Telephone }` (comme `compte-juste`). */
export function reactDiffere(charger: () => Promise<ModuleMiniJeu>): { tele: DeclarationRenduTele; telephone: DeclarationRenduTelephone } {
  let promesse: Promise<ModuleMiniJeu> | null = null;
  const unique = () => (promesse ??= charger());
  return {
    tele: { type: "react", charger: () => unique().then((m) => ({ default: m.Tele })) },
    telephone: { type: "react", charger: () => unique().then((m) => ({ default: m.Telephone })) },
  };
}

/** Garde d’erreur : un module de mini-jeu introuvable (réseau coupé, fichier absent) n’emporte pas toute la page. */
class GardeChargement extends Component<{ children: ReactNode }, { erreur: boolean }> {
  state = { erreur: false };
  static getDerivedStateFromError(): { erreur: boolean } {
    return { erreur: true };
  }
  componentDidCatch(erreur: unknown): void {
    console.error("[mini-jeu] rendu impossible", erreur);
  }
  render(): ReactNode {
    if (this.state.erreur) {
      return (
        <div className="ecran" role="status">
          <p>Le mini-jeu ne se charge pas. Regarde la télé, la partie continue.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function differe<P extends object>(charger: () => Promise<{ default: ComponentType<P> }>): ComponentType<P> {
  const Chargee = lazy(charger) as ComponentType<P>;
  return function Differe(props: P) {
    return (
      <GardeChargement>
        <Suspense fallback={<div aria-busy="true" />}>
          <Chargee {...props} />
        </Suspense>
      </GardeChargement>
    );
  };
}

export function modulePourManifeste(m: ManifesteRendu): ModuleMiniJeu {
  const rendu: RenduDeclare = { tele: m.tele.type, telephone: m.telephone.type };
  const Tele = m.tele.type === "react" ? differe(m.tele.charger) : composantsIframe(m.tele).Tele;
  const Telephone = m.telephone.type === "react" ? differe(m.telephone.charger) : composantsIframe(m.telephone).Telephone;
  return { Tele, Telephone, rendu };
}
