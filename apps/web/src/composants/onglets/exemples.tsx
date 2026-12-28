import { useState } from "react";
import type { Exemple } from "../types";
import { Icone } from "../icone/Icone";
import { Onglets } from "./Onglets";

export const exemples: Exemple[] = [
  {
    nom: "Pendant le parcours",
    surface: "telephone",
    Rendu: () => {
      const [valeur, setValeur] = useState("carte");
      return (
        <Onglets
          etiquette="En attendant ton tour"
          valeur={valeur}
          surChoix={setValeur}
          onglets={[
            { valeur: "carte", libelle: "Carte", icone: <Icone nom="carte" /> },
            { valeur: "paris", libelle: "Paris", icone: <Icone nom="ticket" />, signal: "un dé à parier" },
            { valeur: "objets", libelle: "Mes objets", icone: <Icone nom="sac" />, compte: 2 },
          ]}
        />
      );
    },
  },
];
