import type { Exemple } from "../types";
import { ListeJoueurs } from "./ListeJoueurs";

export const exemples: Exemple[] = [
  {
    nom: "Qui a répondu",
    surface: "tele",
    variante: "cartes",
    Rendu: ({ joueurs }) => {
      const repondus = [joueurs[1]?.id, joueurs[2]?.id];
      return (
        <ListeJoueurs
          etiquette="Réponses"
          lignes={joueurs.map((joueur) => {
            const fait = repondus.includes(joueur.id);
            return { joueur, statut: fait ? "a répondu" : "réfléchit", accent: fait ? "fait" : "aucun" };
          })}
        />
      );
    },
  },
  {
    nom: "Lignes chargées",
    surface: "tele",
    variante: "cartes",
    Rendu: ({ joueurs }) => <ListeJoueurs chargee etiquette="Points de l’extrait" lignes={joueurs.map((joueur, i) => ({ joueur, statut: i ? "titre" : "tout trouvé", valeur: `+${930 - i * 450}`, accent: i ? "partiel" : "fait" }))} />,
  },
  {
    nom: "Points de la manche",
    surface: "tele",
    variante: "compacte",
    Rendu: ({ joueurs }) => <ListeJoueurs variante="compacte" etiquette="Points de la manche" lignes={joueurs.map((joueur, i) => ({ joueur, statut: `${3 + i * 2} km`, valeur: `+${240 - i * 50}` }))} />,
  },
  {
    nom: "Pions seuls",
    surface: "tele",
    variante: "rangee",
    Rendu: ({ joueurs }) => (
      <ListeJoueurs
        variante="rangee"
        etiquette="Épingles posées"
        lignes={joueurs.map((joueur, i) => ({ joueur, accent: i % 2 ? "fait" : "aucun", statut: i % 2 ? "a posé son épingle" : "cherche" }))}
      />
    ),
  },
  {
    nom: "Au téléphone",
    surface: "telephone",
    variante: "cartes",
    Rendu: ({ joueurs }) => <ListeJoueurs etiquette="Prêts" lignes={joueurs.slice(0, 3).map((joueur, i) => ({ joueur, statut: i ? "pas encore" : "prêt", accent: i ? "aucun" : "fait" }))} />,
  },
];
