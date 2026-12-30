"use client";

// Manifeste de rendu d’un mini-jeu : pour chaque surface (télé, téléphone), un type d’hôte.
//   react  : un composant React, chargé en différé (`import()`), au premier affichage du jeu.
//   iframe : une page HTML dans une iframe isolée (HTML, canvas, Godot…), protocole `blink-hote/1`.
//   godot  : (télé) une scène du plateau Godot, que la télé garde chargé toute la partie. Le composant React reste nécessaire :
//            intro, classement final, et secours si le plateau est absent ou en panne. Voir lib/mini-jeu-plateau.ts.
// `modulePourManifeste` fabrique le `ModuleMiniJeu` (`{ Tele, Telephone }`) que le reste du site sait déjà monter :
// ni `MiniJeuTele.tsx` ni `EcranTelephone.tsx` n’ont besoin de connaître le type de rendu.

import { Component, Suspense, createElement, lazy, useState, type ComponentType, type ReactNode } from "react";
import { EcranCentre } from "../composants";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone, RenduDeclare } from "./types";
import { composantsIframe, type ConfigIframe } from "./hotes/HoteIframe";

/** Le composant, s’il est déjà chargé. */
type Deja<P> = () => ComponentType<P> | null;
export type DeclarationRenduTele = { type: "react" | "godot"; charger: () => Promise<{ default: ComponentType<PropsMiniJeuTele> }>; deja?: Deja<PropsMiniJeuTele> } | ({ type: "iframe" } & ConfigIframe);
export type DeclarationRenduTelephone = { type: "react"; charger: () => Promise<{ default: ComponentType<PropsMiniJeuTelephone> }>; deja?: Deja<PropsMiniJeuTelephone> } | ({ type: "iframe" } & ConfigIframe);

export interface ManifesteRendu {
  tele: DeclarationRenduTele;
  telephone: DeclarationRenduTelephone;
}

/** Les mini-jeux différés de la page, à charger d’avance. */
const chargeurs: (() => Promise<unknown>)[] = [];

/** Charge d’avance les mini-jeux, au calme du lobby : une coupure au moment de jouer ne les empêche plus de s’ouvrir. */
export async function prechargerMiniJeux(): Promise<void> {
  await Promise.allSettled(chargeurs.map((charger) => charger()));
}

/** Fabrique d’un rendu React différé à partir du module qui exporte `{ Tele, Telephone }` (comme `compte-juste`). */
export function reactDiffere(charger: () => Promise<ModuleMiniJeu>): { tele: DeclarationRenduTele; telephone: DeclarationRenduTelephone } {
  let promesse: Promise<ModuleMiniJeu> | null = null;
  let jeu: ModuleMiniJeu | null = null;
  // Un échec n’est pas retenu : l’essai suivant recharge.
  const unique = () =>
    (promesse ??= charger().then((m) => (jeu = m)).catch((e: unknown) => {
      promesse = null;
      throw e;
    }));
  chargeurs.push(unique);
  return {
    tele: { type: "react", charger: () => unique().then((m) => ({ default: m.Tele })), deja: () => jeu?.Tele ?? null },
    telephone: { type: "react", charger: () => unique().then((m) => ({ default: m.Telephone })), deja: () => jeu?.Telephone ?? null },
  };
}

/** La télé de ce mini-jeu est une scène du plateau Godot ; son module React sert à l’intro, aux résultats et de secours. */
export function parLePlateau({ tele, telephone }: ManifesteRendu): ManifesteRendu {
  return { tele: tele.type === "react" ? { ...tele, type: "godot" } : tele, telephone };
}

/** Temps avant de réessayer un mini-jeu qui ne s’est pas chargé. */
const NOUVEL_ESSAI_MS = 3000;

/**
 * Garde d’erreur : un module de mini-jeu introuvable (réseau coupé, fichier absent) n’emporte pas toute la page.
 * `surEchec` prépare l’essai suivant, qui part tout seul : le joueur retrouve son mini-jeu sans recharger la page.
 */
class GardeChargement extends Component<{ rendre: () => ReactNode; surEchec: () => void }, { erreur: boolean }> {
  state = { erreur: false };
  minuteur: ReturnType<typeof setTimeout> | undefined;
  static getDerivedStateFromError(): { erreur: boolean } {
    return { erreur: true };
  }
  componentDidCatch(erreur: unknown): void {
    console.error("[mini-jeu] rendu impossible", erreur);
    this.props.surEchec();
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => this.setState({ erreur: false }), NOUVEL_ESSAI_MS);
  }
  componentWillUnmount(): void {
    clearTimeout(this.minuteur);
  }
  render(): ReactNode {
    if (this.state.erreur) {
      return (
        <EcranCentre titre="Le mini-jeu ne se charge pas">Regarde la télé, la partie continue.</EcranCentre>
      );
    }
    return this.props.rendre();
  }
}

function differe<P extends object>({ charger, deja }: { charger: () => Promise<{ default: ComponentType<P> }>; deja?: Deja<P> }): ComponentType<P> {
  // `lazy` retient aussi un échec : après chaque échec, il en faut un neuf.
  const neuve = () => lazy(charger) as ComponentType<P>;
  const jeu = { composant: neuve() };
  return function Differe(props: P) {
    // Déjà chargé, il se monte tout de suite : `lazy` laisserait l’écran vide jusqu’à 300 ms.
    const [direct] = useState(() => deja?.() ?? null);
    return (
      <GardeChargement
        surEchec={() => { jeu.composant = neuve(); }}
        rendre={() => (direct ? createElement(direct, props) : <Suspense fallback={<div aria-busy="true" />}>{createElement(jeu.composant, props)}</Suspense>)}
      />
    );
  };
}

export function modulePourManifeste(m: ManifesteRendu): ModuleMiniJeu {
  const rendu: RenduDeclare = { tele: m.tele.type, telephone: m.telephone.type };
  const Tele = m.tele.type === "iframe" ? composantsIframe(m.tele).Tele : differe(m.tele);
  const Telephone = m.telephone.type === "react" ? differe(m.telephone) : composantsIframe(m.telephone).Telephone;
  return { Tele, Telephone, rendu };
}
