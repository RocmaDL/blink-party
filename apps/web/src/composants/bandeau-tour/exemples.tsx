import type { Exemple } from "../types";
import { BandeauTour } from "./BandeauTour";

export const exemples: Exemple[] = [
  { nom: "Un joueur joue", surface: "tele", variante: "tour", Rendu: ({ joueur }) => <BandeauTour joueur={joueur} /> },
  { nom: "Un joueur joue, avec la consigne", surface: "tele", variante: "tour", Rendu: ({ joueurs }) => <BandeauTour joueur={joueurs[2]} consigne="Il vise quelqu’un" /> },
  { nom: "Tout le monde joue", surface: "tele", variante: "tous", Rendu: ({ joueurs }) => <BandeauTour variante="tous" repondu={2} attendus={joueurs.length} /> },
  { nom: "Personne ne joue", surface: "tele", variante: "attente", Rendu: () => <BandeauTour variante="attente" consigne="On découvre la réponse" /> },
  { nom: "À moi", surface: "telephone", variante: "tour", Rendu: ({ joueur }) => <BandeauTour joueur={joueur} moi consigne="Vise un joueur, ou toi." /> },
  { nom: "Au tour d’un autre", surface: "telephone", variante: "tour", Rendu: ({ joueurs }) => <BandeauTour joueur={joueurs[0]} moi={false} /> },
  { nom: "Tout le monde joue, moi aussi", surface: "telephone", variante: "tous", Rendu: () => <BandeauTour variante="tous" moi consigne="Écris ton nombre." repondu={1} attendus={4} /> },
  { nom: "J’ai répondu", surface: "telephone", variante: "tous", Rendu: () => <BandeauTour variante="tous" moi={false} repondu={3} attendus={4} /> },
  { nom: "Rien à faire", surface: "telephone", variante: "attente", Rendu: () => <BandeauTour variante="attente" moi={false} /> },
];
