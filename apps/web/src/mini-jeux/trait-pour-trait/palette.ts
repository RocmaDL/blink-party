// Les crayons du potager, dans l’ordre du contrat (`couleur` d’un trait). Pas de jaune : il appartient au Blink.
import { TRAIT_GOMME, decoderPoints, type TraitDessine } from "@blink/shared";
import type { TraitLocal } from "./logique";

export interface CrayonCouleur {
  /** Lu par les lecteurs d’écran. */
  nom: string;
  /** Variable de src/styles/tokens.css. */
  jeton: string;
}

export const CRAYONS: readonly CrayonCouleur[] = [
  { nom: "Encre bleu nuit", jeton: "--c-nuit" },
  { nom: "Rouge tomate", jeton: "--j-tomate" },
  { nom: "Orange carotte", jeton: "--j-mandarine" },
  { nom: "Violet aubergine", jeton: "--j-lilas" },
  { nom: "Vert feuille", jeton: "--c-feuille" },
  { nom: "Bleu ciel d’été", jeton: "--c-case-bleue" },
  { nom: "Rose radis", jeton: "--j-rose" },
  { nom: "Brun terre", jeton: "--d-braise" },
];
export const PAPIER = "--c-lampe";
export const NOMS_TAILLES = ["fin", "moyen", "épais"] as const;

/** Toutes les encres, la gomme à sa place : elle peint la couleur du papier. */
export const JETONS: readonly string[] = [...CRAYONS.map((c) => c.jeton).slice(0, TRAIT_GOMME), PAPIER];

/** Les traits de la vue, points décodés. Un trait abîmé est laissé de côté plutôt que d’arrêter l’écran. */
export function lireTraits(traits: readonly TraitDessine[]): TraitLocal[] {
  return traits.flatMap((t) => {
    const points = decoderPoints(t.points);
    return points && points.length > 0 ? [{ id: t.id, couleur: t.couleur, taille: t.taille, points }] : [];
  });
}
