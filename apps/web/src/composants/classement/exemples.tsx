import type { Exemple } from "../types";
import { Classement } from "./Classement";

export const exemples: Exemple[] = [
  {
    nom: "L’écran final d’un jeu",
    surface: "tele",
    variante: "ecran",
    Rendu: ({ joueurs }) => <Classement variante="ecran" surtitre="Films cultes" note="6 extraits joués" unite="pts" lignes={joueurs.map((joueur, i) => ({ joueur, detail: `${6 - i} titres`, valeur: 400 - i * 85 }))} />,
  },
  {
    nom: "Avec une explication seulement",
    surface: "tele",
    variante: "insere",
    Rendu: ({ joueurs }) => <Classement lignes={joueurs.map((joueur, i) => ({ joueur, detail: i ? `${107 + i * 11} (écart ${i * 11})` : "107 (pile)" }))} />,
  },
  {
    nom: "Personne n’a marqué",
    surface: "tele",
    variante: "ecran",
    Rendu: ({ joueurs }) => <Classement variante="ecran" surtitre="Films cultes" issue={{ gagnant: false, departage: "Personne n’a rien trouvé\u00a0: rangs tirés au sort." }} lignes={joueurs.map((joueur) => ({ joueur, detail: "0 titre", valeur: 0 }))} />,
  },
  {
    nom: "Au téléphone, sa ligne encadrée",
    surface: "telephone",
    variante: "insere",
    Rendu: ({ joueurs, joueur }) => <Classement moi={joueur.id} unite="pts" lignes={[...joueurs].reverse().map((j, i) => ({ joueur: j, valeur: 400 - i * 85 }))} />,
  },
];
