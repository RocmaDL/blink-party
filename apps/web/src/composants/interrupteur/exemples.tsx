import { useState } from "react";
import type { Exemple } from "../types";
import { Interrupteur } from "./Interrupteur";

export const exemples: Exemple[] = [
  {
    nom: "Allumé",
    surface: "telephone",
    Rendu: () => {
      const [son, setSon] = useState(true);
      return <Interrupteur actif={son} surChange={setSon}>Son de la télé</Interrupteur>;
    },
  },
  {
    nom: "Coupé",
    surface: "telephone",
    Rendu: () => {
      const [intro, setIntro] = useState(false);
      return <Interrupteur actif={intro} surChange={setIntro} mots={["activée", "passée"]}>Introduction</Interrupteur>;
    },
  },
];
