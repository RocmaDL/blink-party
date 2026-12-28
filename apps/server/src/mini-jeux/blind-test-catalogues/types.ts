// Forme d’un morceau du blind test (fichiers voisins générés par scripts/blind-test-catalogue.mjs).
import type { IdCategorieBlindTest } from "./categories.js";

export interface MorceauBlindTest {
  /** Identifiant du morceau chez Apple. */
  id: string;
  categorie: IdCategorieBlindTest;
  /** 1 : tout le monde le reconnaît. 2 : presque tout le monde ; il n’arrive qu’en seconde moitié de partie. */
  niveau: 1 | 2;
  titre: string;
  autresTitres?: readonly string[];
  artiste: string;
  /** Autres noms acceptés : « GIMS », « Goldman ». */
  autresArtistes?: readonly string[];
  /** Année de la chanson ; pour un écran, celle de l’œuvre. */
  annee: number;
  /** Film, dessin animé, série, émission, jeu : c’est elle qu’on devine. Absente pour une chanson. */
  oeuvre?: string;
  autresOeuvres?: readonly string[];
  /** Extrait AAC de 30 s hébergé par Apple, lu par la télé. */
  extrait: string;
  pochette: string;
}
