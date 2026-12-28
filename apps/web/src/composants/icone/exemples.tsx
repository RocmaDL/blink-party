import type { Exemple } from "../types";
import { Icone, NOMS_ICONES } from "./Icone";

export const exemples: Exemple[] = [
  { nom: "Une icône", surface: "telephone", Rendu: () => <Icone nom="coche" taille={32} etiquette="Fait" /> },
  {
    nom: "Toutes les icônes",
    surface: "tele",
    Rendu: () => (
      <div style={{ display: "flex", gap: "var(--e-6)" }}>
        {NOMS_ICONES.map((nom) => (
          <Icone key={nom} nom={nom} taille={64} etiquette={nom} />
        ))}
      </div>
    ),
  },
];
