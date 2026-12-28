// Le plateau évolue : au premier tour, des cases +4 et +2, le Blink et la Citerne ; le reste arrive par paliers
// (docs/superpowers/specs/2026-12-28-retours-soiree.md, §2). Fonctions pures, communes au serveur, au web et (recopiées) à Godot.
import type { IdObjet, TypeCase } from "./constantes.js";

export const NOUVEAUTES = ["rouges", "paris", "navettes", "boutique", "chaos", "attractions", "final"] as const;
export type IdNouveaute = (typeof NOUVEAUTES)[number];

/** Place de chaque nouveauté dans la partie, de 0 (premier tour) à 1 (dernier tour). */
export const PLACE_NOUVEAUTE: Readonly<Record<IdNouveaute, number>> = {
  rouges: 0.15,
  paris: 0.25,
  navettes: 0.3,
  boutique: 0.45,
  chaos: 0.6,
  attractions: 0.75,
  final: 0.9,
};

/** Nouveauté qui ouvre ce type de case ; absent : ouverte dès le premier tour. */
const OUVERTURE: Partial<Record<TypeCase, IdNouveaute>> = {
  rouge: "rouges",
  boutique: "boutique",
  cadeau: "boutique",
  chaos: "chaos",
  serre: "attractions",
  lunette: "attractions",
  cueillette: "attractions",
  vol_blink: "attractions",
};

/** Tour où s’ouvre cette nouveauté : jamais au premier, au plus tard au dernier. */
export function tourNouveaute(id: IdNouveaute, toursTotal: number): number {
  if (toursTotal <= 1) return 1;
  return Math.min(toursTotal, Math.max(2, 1 + Math.round(PLACE_NOUVEAUTE[id] * (toursTotal - 1))));
}

export function nouveautesDuTour(tour: number, toursTotal: number): IdNouveaute[] {
  return NOUVEAUTES.filter((id) => tourNouveaute(id, toursTotal) === tour);
}

export function nouveautesOuvertes(tour: number, toursTotal: number): IdNouveaute[] {
  return NOUVEAUTES.filter((id) => tourNouveaute(id, toursTotal) <= tour);
}

/** Ce que la case montre et fait : son type, ou `petite` (+2 pièces) tant qu’elle est fermée. `ouvertes` absent : tout est ouvert. */
export function typeVisible(type: TypeCase, ouvertes: readonly IdNouveaute[] | undefined): TypeCase {
  const cle = OUVERTURE[type];
  return cle === undefined || ouvertes === undefined || ouvertes.includes(cle) ? type : "petite";
}

/** Nouveauté qui ouvre ce type de case, ou null. */
export function ouvertureDe(type: TypeCase): IdNouveaute | null {
  return OUVERTURE[type] ?? null;
}

/** Objets vendus : trois simples à l’ouverture, six au palier Chaos, les neuf au palier final. */
export function objetsEnVente(ouvertes: readonly IdNouveaute[] | undefined): IdObjet[] {
  if (ouvertes !== undefined && !ouvertes.includes("boutique")) return [];
  const o: IdObjet[] = ["de_double", "bouclier", "peau_de_banane"];
  if (ouvertes === undefined || ouvertes.includes("chaos")) o.push("ancre", "main_baladeuse", "demi_tour");
  if (ouvertes === undefined || ouvertes.includes("final")) o.push("cle_navette", "de_choisi", "echangeur");
  return o;
}
