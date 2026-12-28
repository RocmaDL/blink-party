"use client";

// Ce que la télé et le téléphone de « Balade ministère » disent ou montrent pareil.

import type { EstimationBalade, JoueurPublic, LieuBalade, TourBalade } from "@blink/shared";
import { nombre } from "../../lib/format";
import { Drapeau, PionCarte } from "./carte";
import { eventail } from "./epingle";

export const km = (d: number) => `${nombre(d)}\u00a0km`;
/** « 0 pt », « 1 pt », « 2 pts » : le pluriel français commence à 2. */
export const pts = (p: number) => `${nombre(p)}\u00a0${Math.abs(p) >= 2 ? "pts" : "pt"}`;

/** « Balade 2 sur 4 », « Dernière balade, points doubles », « Balade d’essai ». */
export function nomBalade(v: TourBalade): string {
  if (v.entrainement) return "Balade d’essai";
  return `${v.derniere ? "Dernière balade" : `Balade\u00a0${v.manche + 1} sur ${v.manches}`}${v.fois === 2 ? ", points doubles" : ""}`;
}

/** La place que prennent le drapeau et les têtes d’épingles de `reperes` : la carte n’écrit rien dessous. */
export function placesReperes(lieu: LieuBalade, estimations: readonly EstimationBalade[], taille: number) {
  return function places(ou: (p: { lat: number; lon: number }) => { x: number; y: number }) {
    const but = ou(lieu);
    const pieds = estimations.map(ou);
    const ecarts = eventail([but, ...pieds], taille).slice(1);
    const m = taille * 1.15;
    return [
      { x0: but.x - taille * 0.1, y0: but.y - m, x1: but.x + m * 0.8, y1: but.y + taille * 0.1 },
      ...pieds.map((p, i) => ({ x0: p.x + ecarts[i]! - taille / 2, y0: p.y - taille * 1.3, x1: p.x + ecarts[i]! + taille / 2, y1: p.y + taille * 0.1 })),
    ];
  };
}

/** Le drapeau du vrai lieu, chaque épingle, et un trait de l’une à l’autre. */
export function reperes(lieu: LieuBalade, estimations: readonly EstimationBalade[], joueurs: readonly JoueurPublic[], taille: number) {
  return function Reperes(ou: (p: { lat: number; lon: number }) => { x: number; y: number }) {
    const but = ou(lieu);
    const pieds = estimations.map(ou);
    // Le drapeau prend sa place : une épingle pile dessus s’écarte.
    const ecarts = eventail([but, ...pieds], taille).slice(1);
    return (
      <>
        {pieds.map((p, i) => <line key={`l-${estimations[i]!.joueurId}`} x1={p.x} y1={p.y} x2={but.x} y2={but.y} className="bm-trait" strokeWidth={taille / 16} strokeDasharray={`${taille / 6} ${taille / 7}`} />)}
        <Drapeau {...but} taille={taille * 1.15} />
        {/* La plus proche par-dessus. */}
        {estimations.map((e, i) => {
          const j = joueurs.find((x) => x.id === e.joueurId);
          return j ? <PionCarte key={e.joueurId} {...pieds[i]!} dx={ecarts[i]} astre={j.astre} couleur={j.couleur} taille={taille} /> : null;
        }).reverse()}
      </>
    );
  };
}
