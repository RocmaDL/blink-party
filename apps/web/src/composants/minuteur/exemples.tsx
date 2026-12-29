import type { Exemple } from "../types";
import { Minuteur } from "./Minuteur";

export const exemples: Exemple[] = [
  { nom: "Barre du téléphone", surface: "telephone", variante: "barre", Rendu: ({ finA, maintenant }) => <Minuteur finA={finA} maintenant={maintenant} /> },
  { nom: "Fin proche", surface: "telephone", variante: "barre", Rendu: ({ finA, maintenant }) => <Minuteur finA={finA} maintenant={maintenant} urgentMs={600_000} /> },
  { nom: "Discret : visible dans les dix dernières secondes", surface: "telephone", variante: "barre", Rendu: ({ finA, maintenant }) => <Minuteur discret finA={finA} maintenant={maintenant} /> },
  { nom: "Secondes", surface: "telephone", variante: "chiffre", Rendu: ({ finA, maintenant }) => <Minuteur variante="chiffre" finA={finA} maintenant={maintenant} /> },
  { nom: "Barre de la télé", surface: "tele", variante: "barre", Rendu: ({ finA, maintenant }) => <Minuteur finA={finA} dureeMs={20_000} maintenant={maintenant} /> },
  { nom: "Secondes sur la télé", surface: "tele", variante: "chiffre", Rendu: ({ finA, maintenant }) => <Minuteur variante="chiffre" finA={finA} maintenant={maintenant} /> },
  { nom: "Secondes discrètes sur la télé", surface: "tele", variante: "chiffre", Rendu: ({ finA, maintenant }) => <Minuteur discret variante="chiffre" finA={finA} maintenant={maintenant} /> },
];
