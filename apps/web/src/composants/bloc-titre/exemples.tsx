import type { Exemple } from "../types";
import { CadreMedia } from "../cadre-media/CadreMedia";
import { BlocTitre } from "./BlocTitre";

export const exemples: Exemple[] = [
  { nom: "La question", surface: "tele", variante: "question", Rendu: () => <BlocTitre titre={"Combien de pièces dans le pot\u00a0?"} /> },
  { nom: "Centré, sur un écran d’introduction", surface: "tele", variante: "question", Rendu: () => <BlocTitre centre titre="Films cultes" sousTitre="6 extraits. Le titre vaut tous les points, l’artiste la moitié." /> },
  {
    nom: "La réponse, avec une image",
    surface: "tele",
    variante: "reponse",
    Rendu: () => <BlocTitre variante="reponse" surtitre="Extrait 7" media={<CadreMedia src="/da/mira.svg" taille={240} />} titre="Here Comes Santa Claus" sousTitre="Doris Day" />,
  },
  { nom: "La réponse est un nombre", surface: "tele", variante: "chiffre", Rendu: () => <BlocTitre variante="chiffre" surtitre="Le bon nombre" titre={107} /> },
];
