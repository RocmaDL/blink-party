// Souvenirs d’une partie : les dessins de « Trait pour trait » et les mèmes de « Mème pas peur », gardés par le serveur et revus
// sur le téléphone (`/souvenirs/<jeton>`).
import type { Couleur } from "./constantes.js";

export type GenreSouvenir = "dessin" | "meme";

export interface Souvenir {
  genre: GenreSouvenir;
  /** Le mot dessiné, ou une légende courte. */
  titre: string;
  auteur: { pseudo: string; couleur: Couleur };
  /** Mème : coups de cœur reçus. */
  coeurs?: number;
  /** De quoi le redessiner : la forme est propre au mini-jeu (packages/shared/src/mini-jeux/<id>.ts). */
  donnees: unknown;
}

/** Réponse de `GET /souvenirs/<jeton>` (serveur de jeu). */
export interface AlbumSouvenirs {
  code: string;
  /** Date de la partie (ms). */
  date: number;
  souvenirs: (Souvenir & { id: string })[];
}
