import type { Exemple } from "../types";
import { CadreMedia } from "./CadreMedia";

export const exemples: Exemple[] = [
  { nom: "Une image", surface: "tele", variante: "image", Rendu: () => <CadreMedia src="/da/mira.svg" alt="Mira, la lune qui anime la partie" taille={360} /> },
  { nom: "Image introuvable", surface: "tele", variante: "image", Rendu: () => <CadreMedia src="/introuvable.png" alt="" taille={360} repli="Pochette indisponible" /> },
  {
    nom: "Un dessin du jeu",
    surface: "telephone",
    variante: "libre",
    Rendu: () => (
      <CadreMedia variante="libre" legende="Vidéo : Fragile Rovers sur YouTube">
        <svg viewBox="0 0 300 140" role="img" aria-label="Un chemin entre deux points">
          <path d="M40 100 Q150 10 260 70" fill="none" stroke="var(--c-lampe)" strokeWidth={4} strokeDasharray="10 9" />
        </svg>
      </CadreMedia>
    ),
  },
];
