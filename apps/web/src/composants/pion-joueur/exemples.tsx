import type { Exemple } from "../types";
import { PionJoueur } from "./PionJoueur";

export const exemples: Exemple[] = [
  {
    nom: "Qui a joué",
    surface: "tele",
    variante: "seul",
    Rendu: ({ joueurs }) => (
      <div style={{ display: "flex", gap: "var(--e-5)" }}>
        {joueurs.map((j, i) => (
          <PionJoueur key={j.id} joueur={j} coche={i < 2} statut={i < 2 ? "a répondu" : "réfléchit"} delai={(i * 0.3) % 1} />
        ))}
      </div>
    ),
  },
  { nom: "En pastille", surface: "tele", variante: "pastille", Rendu: ({ joueur }) => <PionJoueur variante="pastille" joueur={joueur} taille={88} /> },
  { nom: "En colonne", surface: "tele", variante: "colonne", Rendu: ({ joueur }) => <PionJoueur variante="colonne" joueur={joueur} taille={120} /> },
  { nom: "Au téléphone", surface: "telephone", variante: "seul", Rendu: ({ joueur }) => <PionJoueur joueur={joueur} coche statut="a répondu" taille={96} /> },
  { nom: "En pastille au téléphone", surface: "telephone", variante: "pastille", Rendu: ({ joueur }) => <PionJoueur variante="pastille" joueur={joueur} /> },
  { nom: "Déconnecté", surface: "telephone", variante: "colonne", Rendu: ({ joueur }) => <PionJoueur variante="colonne" joueur={{ ...joueur, connecte: false }} taille={64} /> },
];
