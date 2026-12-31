// Le plateau évolue : au premier tour, des cases +4 et +2, le Blink et ce que le plateau a dès le départ ; le reste arrive par
// paliers (docs/superpowers/specs/2026-12-28-retours-soiree.md, §2). Chaque plateau dit lui-même quand s’ouvrent ses nouveautés
// et quelles cases elles ouvrent (`Plateau.ouverture`, `Plateau.ouvreCases`). Fonctions pures, communes au serveur, au web et
// (recopiées) à Godot.
import type { IdObjet, TypeCase } from "./constantes.js";
import { aMecanique, type IdMecanique, type Plateau } from "./plateau.js";

/** Toutes les nouveautés, dans l’ordre où on les annonce quand deux arrivent au même tour. Aucun plateau ne les a toutes. */
export const NOUVEAUTES = ["rouges", "paris", "navettes", "boutique", "jardin", "chaos", "attractions", "pie", "final"] as const;
export type IdNouveaute = (typeof NOUVEAUTES)[number];

/** Tour où s’ouvre cette nouveauté : jamais au premier, au plus tard au dernier. `Infinity` si le plateau ne l’a pas. */
export function tourNouveaute(id: IdNouveaute, toursTotal: number, plateau: Plateau): number {
  const place = plateau.ouverture[id];
  if (place === undefined) return Infinity;
  if (toursTotal <= 1) return 1;
  return Math.min(toursTotal, Math.max(2, 1 + Math.round(place * (toursTotal - 1))));
}

export function nouveautesDuTour(tour: number, toursTotal: number, plateau: Plateau): IdNouveaute[] {
  return NOUVEAUTES.filter((id) => tourNouveaute(id, toursTotal, plateau) === tour);
}

export function nouveautesOuvertes(tour: number, toursTotal: number, plateau: Plateau): IdNouveaute[] {
  return NOUVEAUTES.filter((id) => tourNouveaute(id, toursTotal, plateau) <= tour);
}

/**
 * Cette nouveauté compte-t-elle déjà ? Oui si elle est ouverte, si le plateau n’évolue pas (`ouvertes` absent), ou si elle n’a
 * pas de palier sur ce plateau : ce qu’il a sans l’annoncer est là dès le premier tour (voir aussi `aMecanique`).
 */
export function nouveauteActive(id: IdNouveaute, ouvertes: readonly IdNouveaute[] | undefined, plateau: Plateau): boolean {
  return ouvertes === undefined || ouvertes.includes(id) || plateau.ouverture[id] === undefined;
}

/** Nouveauté qui apporte les duels : la Pie là où elle a son palier, sinon les attractions. */
export function palierDuels(plateau: Plateau): IdNouveaute {
  return plateau.ouverture.pie === undefined ? "attractions" : "pie";
}

/** Nouveauté qui permet de payer le Grand Tournesol : le jardin là où il a son palier, sinon les attractions. */
export function palierTournesol(plateau: Plateau): IdNouveaute {
  return plateau.ouverture.jardin === undefined ? "attractions" : "jardin";
}

/** Ce que la case montre et fait : son type, ou `petite` (+2 pièces) tant qu’elle est fermée. `ouvertes` absent : tout est ouvert. */
export function typeVisible(type: TypeCase, ouvertes: readonly IdNouveaute[] | undefined, plateau: Plateau): TypeCase {
  const cle = plateau.ouvreCases[type];
  return cle === undefined || ouvertes === undefined || ouvertes.includes(cle) ? type : "petite";
}

/** Nouveauté qui ouvre ce type de case sur ce plateau, ou null. */
export function ouvertureDe(type: TypeCase, plateau: Plateau): IdNouveaute | null {
  return plateau.ouvreCases[type] ?? null;
}

/** Objets qui ne servent à rien sans leur mécanique. */
const MECANIQUE_DE_OBJET: Partial<Record<IdObjet, IdMecanique>> = { cle_navette: "navettes", graine: "pousses" };

/** Cet objet existe-t-il sur ce plateau ? Pas de Clé de navette sans navettes, pas de Graine sans Pousses. */
export function objetExiste(objet: IdObjet, plateau: Plateau): boolean {
  const mecanique = MECANIQUE_DE_OBJET[objet];
  return mecanique === undefined || aMecanique(plateau, mecanique);
}

/** Objets vendus : trois simples à l’ouverture, trois de plus au palier Chaos, les derniers au palier final. */
export function objetsEnVente(ouvertes: readonly IdNouveaute[] | undefined, plateau: Plateau): IdObjet[] {
  if (ouvertes !== undefined && !ouvertes.includes("boutique")) return [];
  const o: IdObjet[] = ["de_double", "bouclier", "peau_de_banane"];
  if (ouvertes === undefined || ouvertes.includes("chaos")) o.push("ancre", "main_baladeuse", "demi_tour");
  if (ouvertes === undefined || ouvertes.includes("final")) o.push("cle_navette", "de_choisi", "echangeur");
  return o.filter((objet) => objetExiste(objet, plateau));
}
