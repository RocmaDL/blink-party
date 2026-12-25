import type { Exemple } from "../types";
import { Panneau } from "./Panneau";

export const exemples: Exemple[] = [
  {
    nom: "Au téléphone",
    surface: "telephone",
    variante: "releve",
    Rendu: () => (
      <Panneau titre="Réglages">
        <p>12 tours, fin vers 23{"\u00a0"}h{"\u00a0"}40</p>
      </Panneau>
    ),
  },
  { nom: "Groupe secondaire", surface: "telephone", variante: "contour", Rendu: () => <Panneau variante="contour" serre>Tu peux encore changer d’avis.</Panneau> },
  {
    nom: "Pendant un mini-jeu",
    surface: "tele",
    variante: "nuit",
    Rendu: () => (
      <Panneau variante="nuit" titre="Les indices">
        <p>Ce pays a trois langues officielles.</p>
      </Panneau>
    ),
  },
];
