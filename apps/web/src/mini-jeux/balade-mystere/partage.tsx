"use client";

// Ce que la télé et le téléphone de « Balade ministère » disent ou montrent pareil.

import type { EstimationBalade, JoueurPublic, LieuBalade, TourBalade } from "@blink/shared";
import type { Regard } from "../../da";
import { nombre } from "../../lib/format";
import { Drapeau, HAUTEUR_TETE, PionCarte } from "./carte";
import { eventail, jalons } from "./epingle";

export const km = (d: number) => `${nombre(d)}\u00a0km`;
/** « 0 pt », « 1 pt », « 2 pts » : le pluriel français commence à 2. */
export const pts = (p: number) => `${nombre(p)}\u00a0${Math.abs(p) >= 2 ? "pts" : "pt"}`;

/** « Balade 2 sur 4 », « Dernière balade, points doubles », « Balade d’essai ». */
export function nomBalade(v: TourBalade): string {
  if (v.entrainement) return "Balade d’essai";
  return `${v.derniere ? "Dernière balade" : `Balade\u00a0${v.manche + 1} sur ${v.manches}`}${v.fois === 2 ? ", points doubles" : ""}`;
}

/** À la télé, la voix dit « Et c’était… » sur le monde entier, puis la carte plonge ; le nom s’ouvre quand elle se pose. */
export const PLONGEON_APRES_MS = 500;
export const PLONGEON_MS = 1_700;
export const NOM_MS = PLONGEON_APRES_MS + PLONGEON_MS;

/** Trop loin pour en être fier. */
const LOIN_KM = 5_000;
export const humeur = (i: number, distanceKm: number) => (distanceKm > LOIN_KM ? "decu" : i === 0 ? "malin" : "bas");

type Ou = (p: { lat: number; lon: number }) => { x: number; y: number };

/** Où tombe chaque épingle : son pied, l’écart et la taille de sa tête. La plus proche est plus grande : elle se voit de loin. */
export function placerTetes(but: { x: number; y: number }, pieds: readonly { x: number; y: number }[], taille: number, largeur: number) {
  const tetes = pieds.map((p, i) => ({ x: p.x, y: p.y - HAUTEUR_TETE * (i === 0 ? 1.4 : 1) * taille, taille: (i === 0 ? 1.4 : 1) * taille }));
  const drapeau = { x: but.x + taille * 0.4, y: but.y - taille * 0.75, taille };
  const ecarts = eventail(tetes, [drapeau, ...[but, ...pieds].map((p) => ({ ...p, taille: taille * 0.2 }))], largeur);
  return tetes.map((t, i) => ({ pied: pieds[i]!, ecart: ecarts[i]!, tete: { ...t, x: t.x + ecarts[i]!.x, y: t.y + ecarts[i]!.y } }));
}

const autour = ({ x, y }: { x: number; y: number }, r: number) => ({ x0: x - r, y0: y - r, x1: x + r, y1: y + r });

/** L’arrondi du haut de la carte (`--r-feuille`) : un nom y serait rogné. */
export const arrondi = ({ largeur }: { largeur: number }) => [
  { x0: 0, y0: 0, x1: largeur, y1: 4 },
  ...[0, 0.84 * largeur].map((x) => ({ x0: x, y0: 0, x1: x + 0.16 * largeur, y1: 22 })),
];

/** La place que prennent le drapeau, les têtes d’épingles et les traits de `reperes` : la carte n’écrit rien dessous. */
export function placesReperes(lieu: LieuBalade, estimations: readonly EstimationBalade[], taille: number) {
  return function places(ou: Ou, cadre: { largeur: number }) {
    const but = ou(lieu);
    return [
      { x0: but.x - taille * 0.1, y0: but.y - taille * 1.2, x1: but.x + taille, y1: but.y + taille * 0.1 },
      ...placerTetes(but, estimations.map(ou), taille, cadre.largeur).flatMap(({ pied, tete }) => [autour(tete, tete.taille / 2), autour(pied, taille * 0.2), ...jalons(pied, but).map((p) => autour(p, 8))]),
    ];
  };
}

/**
 * Le drapeau du vrai lieu, chaque épingle, et un trait de l’une à l’autre. `chute` : quand tombe la i-ième, le drapeau à `chute(-1)`.
 * `trait` : quand part son trait ; par défaut, dès qu’elle a touché le sol. `regard` : la tête que fait chacun.
 */
export function reperes(lieu: LieuBalade, estimations: readonly EstimationBalade[], joueurs: readonly JoueurPublic[], taille: number, chute: (i: number) => number, trait = (i: number) => chute(i) + 260, regard: (i: number, distanceKm: number) => Regard = humeur) {
  return function Reperes(ou: Ou, cadre: { largeur: number }) {
    const but = ou(lieu);
    const places = placerTetes(but, estimations.map(ou), taille, cadre.largeur);
    return (
      <>
        {places.map(({ pied }, i) => <line key={estimations[i]!.joueurId} x1={pied.x} y1={pied.y} x2={but.x} y2={but.y} className="bm-trait" style={{ transformOrigin: `${pied.x}px ${pied.y}px`, animationDelay: `${trait(i)}ms` }} strokeWidth={taille / 13} strokeDasharray={`${taille / 6} ${taille / 6}`} />)}
        <Drapeau {...but} taille={taille * 1.15} delai={chute(-1)} />
        {/* La plus proche par-dessus. */}
        {estimations.map((e, i) => {
          const j = joueurs.find((x) => x.id === e.joueurId);
          const { pied, ecart, tete } = places[i]!;
          return j ? <PionCarte key={e.joueurId} {...pied} ecart={ecart} astre={j.astre} couleur={j.couleur} taille={tete.taille} regard={regard(i, e.distanceKm)} delai={chute(i)} /> : null;
        }).reverse()}
      </>
    );
  };
}
