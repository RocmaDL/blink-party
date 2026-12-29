// Grand quiz : le modèle commun à toutes les questions, générées (drapeaux, capitales, carte, maths) ou écrites.

export type Niveau = "facile" | "moyen" | "difficile";

export type IdCategorieQuiz =
  | "drapeaux"
  | "capitales"
  | "carte"
  | "maths"
  | "culture-generale"
  | "histoire"
  | "geographie"
  | "sciences"
  | "nature"
  | "langue-francaise"
  | "cinema-series"
  | "musique"
  | "sport"
  | "jeux-video"
  | "art-litterature"
  | "cuisine"
  | "marques";

export const NOMS_CATEGORIES: Record<IdCategorieQuiz, string> = {
  drapeaux: "Drapeaux",
  capitales: "Capitales",
  carte: "Carte",
  maths: "Maths",
  "culture-generale": "Culture générale",
  histoire: "Histoire",
  geographie: "Géographie",
  sciences: "Sciences",
  nature: "Nature et animaux",
  "langue-francaise": "Langue française",
  "cinema-series": "Cinéma et séries",
  musique: "Musique",
  sport: "Sport",
  "jeux-video": "Jeux vidéo",
  "art-litterature": "Art et littérature",
  cuisine: "Cuisine",
  marques: "Marques",
};

export type ChoixQuiz = { texte: string } | { drapeau: string };

export type SupportQuiz = { forme: "texte" } | { forme: "drapeau"; iso2: string } | { forme: "carte"; numerique: string } | { forme: "calcul" };

export interface QuestionQuiz {
  /** Unique et stable : une question n’est jamais reposée dans la partie. */
  cle: string;
  categorie: IdCategorieQuiz;
  niveau: Niveau;
  enonce: string;
  support: SupportQuiz;
  choix: [ChoixQuiz, ChoixQuiz, ChoixQuiz, ChoixQuiz];
  bonne: 0 | 1 | 2 | 3;
}

export interface QuestionEcrite {
  niveau: Niveau;
  question: string;
  bonne: string;
  leurres: [string, string, string];
  source?: string;
}

/** Questions écrites, rangées par catégorie. */
export type QuestionsEcrites = Partial<Record<IdCategorieQuiz, readonly QuestionEcrite[]>>;
