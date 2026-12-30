import type { Exemple } from "../types";
import { Bouton } from "../bouton/Bouton";
import { Ligne } from "../ligne/Ligne";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import { Feuille } from "./Feuille";

export const exemples: Exemple[] = [
  {
    nom: "Une question",
    surface: "telephone",
    variante: "simple",
    Rendu: ({ joueur }) => (
      <Feuille titre={"Quitter la partie\u00a0?"} fermer={() => undefined} joueur={joueur}>
        <p>Un bot jouera à ta place.</p>
        <Bouton large data-focus-initial>Je reste</Bouton>
        <Bouton large variante="secondaire">Quitter</Bouton>
      </Feuille>
    ),
  },
  {
    nom: "Une liste longue",
    surface: "telephone",
    variante: "haute",
    Rendu: ({ joueurs }) => (
      <Feuille variante="haute" titre={"Qui devient Capitaine\u00a0?"} fermer={() => undefined}>
        {[...joueurs, ...joueurs].map((j, i) => <Ligne key={i} titre={j.pseudo} debut={<PionJoueur joueur={j} taille={44} />} surAppui={() => undefined} />)}
      </Feuille>
    ),
  },
];
