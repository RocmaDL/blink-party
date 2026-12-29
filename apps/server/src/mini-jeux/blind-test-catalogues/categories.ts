// Les catégories du blind test. Elles changent à chaque extrait : jamais deux fois la même dans une partie (blind-test-tirage.ts).
// Écrit à la main ; les morceaux, eux, viennent de scripts/blind-test-listes/.

export type IdCategorieBlindTest =
  | "fr-60-70" | "fr-80" | "fr-90" | "fr-2000" | "fr-2010" | "fr-2020"
  | "int-60-70" | "int-80" | "int-90" | "int-2000" | "int-2010" | "int-2020"
  | "rap" | "dance"
  | "film" | "dessin-anime" | "anime" | "serie" | "emission" | "jeu-video";

/** `france` et `monde` : une décennie chacune. `ecran` : on devine une œuvre, pas une chanson. */
export type FamilleBlindTest = "france" | "monde" | "rap" | "dance" | "ecran";

export interface DefCategorieBlindTest {
  /** Ce que la télé annonce en grand. */
  nom: string;
  precision: string | null;
  famille: FamilleBlindTest;
  /** Écran : ce qu’on cherche (« Film »), et la consigne. */
  genre?: string;
  demande: string;
  /** Exemples grisés dans le champ ; le premier qui ne parle d’aucun morceau de la partie est montré. */
  exemples: readonly string[];
}

const DEMANDE_CHANSON = "Écris le titre et l’artiste.";
/** Vingt signes au plus : au-delà, l’exemple est coupé dans le champ d’un petit téléphone. */
const EXEMPLES_CHANSON = ["Zaz Je veux", "Stromae Papaoutai", "Toto Africa", "Khaled Aïcha", "Cher Believe", "Adele Hello"];

const chanson = (nom: string, precision: string | null, famille: FamilleBlindTest): DefCategorieBlindTest => ({ nom, precision, famille, demande: DEMANDE_CHANSON, exemples: EXEMPLES_CHANSON });
const france = (nom: string) => chanson(nom, "Chanson française", "france");
const monde = (nom: string) => chanson(nom, "Tube international", "monde");
const ecran = (genre: string, demande: string, exemples: string[]): DefCategorieBlindTest => ({ nom: genre, precision: null, famille: "ecran", genre, demande, exemples });

export const CATEGORIES_BLIND_TEST: Readonly<Record<IdCategorieBlindTest, DefCategorieBlindTest>> = {
  "fr-60-70": france("Années 60 et 70"),
  "fr-80": france("Années 80"),
  "fr-90": france("Années 90"),
  "fr-2000": france("Années 2000"),
  "fr-2010": france("Années 2010"),
  "fr-2020": france("Années 2020"),
  "int-60-70": monde("Années 60 et 70"),
  "int-80": monde("Années 80"),
  "int-90": monde("Années 90"),
  "int-2000": monde("Années 2000"),
  "int-2010": monde("Années 2010"),
  "int-2020": monde("Années 2020"),
  rap: chanson("Rap français", null, "rap"),
  dance: chanson("Dance et soirée", null, "dance"),
  film: ecran("Film", "Écris le nom du film.", ["Titanic", "Le Parrain", "Dirty Dancing"]),
  "dessin-anime": ecran("Dessin animé", "Écris le nom du dessin animé.", ["Le Roi lion", "Aladdin", "Vaiana"]),
  anime: ecran("Animé", "Écris le nom de l’animé.", ["Naruto", "One Piece", "Goldorak"]),
  serie: ecran("Série", "Écris le nom de la série.", ["Friends", "Malcolm", "Game of Thrones"]),
  emission: ecran("Émission télé", "Écris le nom de l’émission.", ["Fort Boyard", "Koh-Lanta", "Intervilles"]),
  "jeu-video": ecran("Jeu vidéo", "Écris le nom du jeu.", ["Minecraft", "Tetris", "Super Mario"]),
};
