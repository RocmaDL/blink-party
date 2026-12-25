import type { Exemple } from "../types";
import { BlocTitre } from "../bloc-titre/BlocTitre";
import { CadreMedia } from "../cadre-media/CadreMedia";
import { Classement } from "../classement/Classement";
import { ListeJoueurs } from "../liste-joueurs/ListeJoueurs";
import { Colonnes } from "./Colonnes";

export const exemples: Exemple[] = [
  {
    nom: "Une question et les réponses",
    surface: "tele",
    variante: "moities",
    Rendu: ({ joueurs }) => (
      <Colonnes
        gauche={<BlocTitre titre={"Combien de pièces dans le pot\u00a0?"} />}
        droite={<ListeJoueurs etiquette="Réponses" lignes={joueurs.map((joueur) => ({ joueur, statut: "réfléchit" }))} />}
      />
    ),
  },
  {
    nom: "Un nombre et le classement",
    surface: "tele",
    variante: "etroite",
    Rendu: ({ joueurs }) => (
      <Colonnes
        variante="etroite"
        gauche={<BlocTitre variante="chiffre" surtitre="Le bon nombre" titre={107} />}
        droite={<Classement lignes={joueurs.map((joueur, i) => ({ joueur, detail: `écart ${i * 11}` }))} />}
      />
    ),
  },
  {
    nom: "Une grande image et les points",
    surface: "tele",
    variante: "large",
    Rendu: ({ joueurs }) => (
      <Colonnes
        variante="large"
        gauche={<CadreMedia variante="libre" legende="Une carte, un dessin, une vidéo"><div style={{ height: 420, background: "var(--d-allee)" }} /></CadreMedia>}
        droite={<ListeJoueurs variante="compacte" etiquette="Points" lignes={joueurs.map((joueur, i) => ({ joueur, valeur: `+${240 - i * 50}` }))} />}
      />
    ),
  },
  {
    nom: "Le gagnant en image et le classement final",
    surface: "tele",
    variante: "classement",
    Rendu: ({ joueurs }) => (
      <Colonnes
        variante="classement"
        gauche={<CadreMedia variante="libre" legende="Le meilleur de la partie"><div style={{ height: 420, background: "var(--d-allee)" }} /></CadreMedia>}
        droite={<Classement lignes={joueurs.map((joueur, i) => ({ joueur, valeur: 10_250 - i * 1_300 }))} />}
      />
    ),
  },
];
