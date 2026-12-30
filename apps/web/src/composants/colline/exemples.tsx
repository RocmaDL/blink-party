import type { Exemple } from "../types";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import { Colline } from "./Colline";

export const exemples: Exemple[] = [
  {
    nom: "Qui a répondu",
    surface: "tele",
    Rendu: ({ joueurs }) => (
      <div style={{ position: "relative", height: 460, overflow: "hidden" }}>
        <Colline joueurs={joueurs} faits={new Set([joueurs[1]!.id])} />
      </div>
    ),
  },
  {
    nom: "Ce que chacun gagne",
    surface: "tele",
    Rendu: ({ joueurs }) => (
      <div style={{ position: "relative", height: 460, overflow: "hidden" }}>
        <Colline
          joueurs={joueurs}
          faits={new Set([joueurs[0]!.id])}
          mots={new Map([[joueurs[0]!.id, "+300"]])}
          regard="decu"
          regards={new Map([[joueurs[0]!.id, "clin"]])}
        />
      </div>
    ),
  },
  {
    nom: "Il y a de la musique, et tous regardent à droite",
    surface: "tele",
    Rendu: ({ joueurs }) => (
      <div style={{ position: "relative", height: 460, overflow: "hidden" }}>
        <Colline joueurs={joueurs} vers={0.8} danse />
      </div>
    ),
  },
  {
    nom: "Celui qu’on accuse, tout en haut",
    surface: "tele",
    Rendu: ({ joueurs }) => (
      <div style={{ position: "relative", height: 860, overflow: "hidden" }}>
        <Colline joueurs={joueurs.slice(1)} vers={0.5} mots={new Map()} sommet={<PionJoueur joueur={joueurs[0]!} taille={360} regard="surpris" />} />
      </div>
    ),
  },
];
