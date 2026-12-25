import { useState } from "react";
import type { Exemple } from "../types";
import { Bouton } from "../bouton/Bouton";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import { Ligne } from "./Ligne";

export const exemples: Exemple[] = [
  {
    nom: "Avec une action",
    surface: "telephone",
    variante: "pleine",
    Rendu: ({ joueur }) => <Ligne debut={<PionJoueur joueur={joueur} />} titre={joueur.pseudo} detail="À 4 cases de toi" fin={<Bouton taille="compact">Choisir</Bouton>} />,
  },
  {
    nom: "Toute la ligne se touche",
    surface: "telephone",
    variante: "pleine",
    Rendu: () => {
      const [choisie, setChoisie] = useState(true);
      return <Ligne titre="Par le Verger" detail="6 cases avant le Blink" surAppui={() => setChoisie(!choisie)} choisie={choisie} />;
    },
  },
  { nom: "Désactivée", surface: "telephone", variante: "pleine", Rendu: () => <Ligne titre="Par le Port" detail="Route coupée" surAppui={() => undefined} desactivee /> },
  { nom: "Sans fond", surface: "telephone", variante: "nue", Rendu: () => <Ligne variante="nue" titre="Extraits trouvés" fin="4 sur 6" /> },
  { nom: "Sur la télé", surface: "tele", variante: "pleine", Rendu: () => <Ligne titre="Le plus rapide" fin="3,2 s" /> },
];
