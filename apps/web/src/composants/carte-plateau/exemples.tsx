import { useState } from "react";
import { PLATEAU_POTAGER_SATURNE as plateau } from "@blink/shared";
import type { Exemple } from "../types";
import { CartePlateau } from "./CartePlateau";

const cases = plateau.cases.map((c) => c.id);

export const exemples: Exemple[] = [
  {
    nom: "Explorer le parcours",
    surface: "telephone",
    Rendu: ({ joueur, joueurs }) => {
      const [choisie, setChoisie] = useState<string | null>(null);
      return (
        <div style={{ display: "flex", width: "100%", maxWidth: 360, height: 460 }}>
          <CartePlateau
            plateau={plateau}
            joueurs={joueurs.map((j, i) => ({ ...j, position: cases[(i * 9 + 2) % cases.length]! }))}
            moiId={joueur.id}
            actifId={joueurs[1]?.id}
            caseBlink={cases[20]!}
            prixBlink={20}
            distanceBlink={7}
            aide={choisie === null && "Touche une case"}
            navettes={[1, 2]}
            tournesol="est"
            citerne={17}
            atteignables={new Map([[cases[4]!, [2]], [cases[7]!, [5]]])}
            caseChoisie={choisie}
            surCase={setChoisie}
            reperes={[{ caseId: cases[20]!, libelle: "Le Blink" }]}
            etiquette="Le plateau"
          />
        </div>
      );
    },
  },
];
