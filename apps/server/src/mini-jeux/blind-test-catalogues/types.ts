// Types des catalogues du blind test (fichiers voisins générés par scripts/blind-test-catalogue.mjs).

export interface MorceauBlindTest {
  id: string;
  titre: string;
  artiste: string;
  /** Invités absents de `artiste` (« feat. » du titre d’origine). Ils valent l’artiste en jeu. */
  invites?: readonly string[];
  /** Extrait AAC de 30 s hébergé par Apple, lu par la télé. */
  extrait: string;
  pochette: string;
}

export interface CatalogueBlindTest {
  id: string;
  /** Nom affiché sur la télé et les téléphones (« Top 100 France »). */
  nom: string;
  morceaux: readonly MorceauBlindTest[];
}
