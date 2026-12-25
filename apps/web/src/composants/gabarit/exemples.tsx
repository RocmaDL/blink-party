import { useState } from "react";
import type { Exemple } from "../types";
import { Bouton } from "../bouton/Bouton";
import { Champ } from "../champ/Champ";
import { Minuteur } from "../minuteur/Minuteur";
import { Gabarit } from "./Gabarit";

export const exemples: Exemple[] = [
  {
    nom: "Un nombre à envoyer",
    surface: "telephone",
    variante: "centre",
    Rendu: ({ finA, maintenant }) => {
      const [saisie, setSaisie] = useState("");
      return (
        <Gabarit
          consigne={<><b>Combien de pièces dans le pot{"\u00a0"}?</b> Le plus proche gagne.</>}
          minuteur={<Minuteur finA={finA} maintenant={maintenant} />}
          bas={<Bouton large disabled={saisie === ""}>Envoyer</Bouton>}
        >
          <Champ variante="nombre" etiquette="Ton estimation (0 à 999)" valeur={saisie} surChange={setSaisie} maxLength={3} />
        </Gabarit>
      );
    },
  },
  {
    nom: "Un dessin qui prend la place",
    surface: "telephone",
    variante: "plein",
    Rendu: ({ finA, maintenant }) => (
      <Gabarit variante="plein" consigne={<b>Où se passe la balade{"\u00a0"}?</b>} minuteur={<Minuteur finA={finA} maintenant={maintenant} />} bas={<Bouton large disabled>Valider mon épingle</Bouton>}>
        <div style={{ flex: 1, borderRadius: "var(--r-carte)", background: "var(--d-allee)" }} />
      </Gabarit>
    ),
  },
  {
    nom: "Un texte à taper",
    surface: "telephone",
    variante: "clavier",
    Rendu: ({ finA, maintenant }) => {
      const [texte, setTexte] = useState("");
      return (
        <Gabarit variante="clavier" consigne={<b>Quel est ce titre{"\u00a0"}?</b>} minuteur={<Minuteur finA={finA} maintenant={maintenant} />} bas={<p>Aucune pénalité pour une erreur</p>}>
          <Champ etiquette="Titre (ou artiste, pour la moitié)" valeur={texte} surChange={setTexte} placeholder="Tape ta réponse" />
          <Bouton large disabled={texte === ""}>Envoyer</Bouton>
        </Gabarit>
      );
    },
  },
];
