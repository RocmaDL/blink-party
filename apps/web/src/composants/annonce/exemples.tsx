import type { Exemple } from "../types";
import { Annonce } from "./Annonce";

export const exemples: Exemple[] = [
  { nom: "Un mot", surface: "telephone", variante: "mot", Rendu: () => <Annonce titre="Crayon usé">Annule un trait pour continuer.</Annonce> },
  { nom: "Un mot, avec quelqu’un", surface: "telephone", variante: "mot", Rendu: ({ joueurs }) => <Annonce titre={joueurs[0]!.pseudo} joueur={joueurs[0]}>embarque</Annonce> },
  { nom: "Un mot sur la télé", surface: "tele", variante: "mot", Rendu: ({ joueurs }) => <Annonce titre={joueurs[2]!.pseudo} joueur={joueurs[2]}>est de retour</Annonce> },
  {
    nom: "À qui le tour",
    surface: "tele",
    variante: "lentille",
    Rendu: ({ joueurs }) => (
      <div style={{ position: "relative", height: 700, overflow: "hidden" }}>
        <Annonce variante="lentille" surtitre="C’est à" titre={joueurs[0]!.pseudo} joueur={joueurs[0]} />
      </div>
    ),
  },
  {
    nom: "Le carton d’un jeu",
    surface: "tele",
    variante: "carton",
    Rendu: ({ joueurs }) => (
      <div style={{ position: "relative", height: 788, overflow: "hidden" }}>
        <Annonce variante="carton" surtitre={"Clin d’œil n°\u00a02"} titre="Compte juste" equipe={joueurs}>Compte les pièces du pot avant qu’il se ferme.</Annonce>
      </div>
    ),
  },
];
