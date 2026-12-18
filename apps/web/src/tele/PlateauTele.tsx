"use client";

// Plateau de la Télé : <Plateau3D> (packages/plateau3d). Si WebGL manque ou si le plateau 3D plante,
// on retombe sur un dessin 2D du même plateau, pour que la partie reste jouable.

import { Component, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";

// Chargé côté navigateur seulement (WebGL, pas de rendu serveur).
const Plateau3D = dynamic(() => import("@blink/plateau3d").then((m) => m.Plateau3D), { ssr: false });
import { PLATEAU_ANNEAU_NAVETTES, type Evenement, type EtatPublic } from "@blink/shared";
import { Pion } from "../da";

const COTE = 790;
const DEBORD_HAUT = 130;

function PlateauProvisoire({ etat }: { etat: EtatPublic }) {
  const plateau = PLATEAU_ANNEAU_NAVETTES;
  const cases = new Map(plateau.cases.map((c) => [c.id, c]));
  const decalX = (1090 - COTE) / 2;
  const pos = (id: string) => {
    const c = cases.get(id);
    return c ? { x: decalX + c.x * COTE, y: c.y * COTE } : null;
  };
  // Pions regroupés par case pour les décaler en rosace.
  const groupes = new Map<string, number>();
  return (
    <div className="plateau-prov" aria-label="Plateau">
      <div className="plateau-prov__planete">Anneau et navettes</div>
      {plateau.cases.map((c) => {
        const p = pos(c.id);
        if (!p) return null;
        const estBlink = c.id === etat.plateau.caseBlink;
        return <i key={c.id} className={`case-prov case-prov--${estBlink ? "blink" : c.type}`} style={{ left: p.x, top: p.y }} />;
      })}
      {etat.joueurs.map((j, k) => {
        if (!j.position) return null;
        const p = pos(j.position);
        if (!p) return null;
        const n = groupes.get(j.position) ?? 0;
        groupes.set(j.position, n + 1);
        const ang = (n * 2 * Math.PI) / 4;
        const dx = n === 0 ? 0 : Math.cos(ang) * 30;
        const dy = n === 0 ? 0 : Math.sin(ang) * 22;
        return (
          <div key={j.id} className="pion-prov" style={{ left: p.x + dx, top: p.y + dy }}>
            <span className="bp-etiquette" style={{ ["--joueur" as string]: `var(--j-${j.couleur})` }}>{j.pseudo}</span>
            <Pion astre={j.astre} couleur={j.couleur} taille={72} delai={(k * 0.31) % 1} estompe={!j.connecte} />
          </div>
        );
      })}
    </div>
  );
}

class Frontiere extends Component<{ repli: ReactNode; children: ReactNode }, { echec: boolean }> {
  state = { echec: false };
  static getDerivedStateFromError() {
    return { echec: true };
  }
  componentDidCatch(e: unknown) {
    console.warn("[plateau] le plateau 3D a échoué, repli en 2D", e);
  }
  render() {
    return this.state.echec ? this.props.repli : this.props.children;
  }
}

function webglDisponible(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

const sansAbonnement = () => () => undefined;
let webglCache: boolean | null = null;
function webglMemo(): boolean {
  if (webglCache === null) webglCache = webglDisponible();
  return webglCache;
}

export function PlateauTele({ etat, evenements, onEvenementsJoues, force2d = false }: { etat: EtatPublic; evenements: Evenement[]; onEvenementsJoues: (ids: string[]) => void; force2d?: boolean }) {
  const webgl = useSyncExternalStore(sansAbonnement, webglMemo, () => null);
  if (webgl === null) return null;
  if (!webgl || force2d) return <PlateauProvisoire etat={etat} />;
  return (
    <Frontiere repli={<PlateauProvisoire etat={etat} />}>
      {/* Le canvas déborde vers le haut (sous l’en-tête) pour laisser la place aux pseudos empilés et agrandir le plateau. */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: -DEBORD_HAUT }}>
        <Plateau3D etat={etat} evenements={evenements} onEvenementsJoues={onEvenementsJoues} cheminAssets="/da" />
      </div>
    </Frontiere>
  );
}
