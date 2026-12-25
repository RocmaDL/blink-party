import { useState } from "react";
import type { Exemple } from "../types";
import { Bouton } from "../bouton/Bouton";
import { Icone } from "../icone/Icone";
import { Champ } from "./Champ";

export const exemples: Exemple[] = [
  {
    nom: "Un texte",
    surface: "telephone",
    variante: "texte",
    Rendu: () => {
      const [texte, setTexte] = useState("");
      return <Champ etiquette="Titre (ou artiste, pour la moitié)" valeur={texte} surChange={setTexte} placeholder="Tape ta réponse" maxLength={60} />;
    },
  },
  {
    nom: "Avec son bouton d’envoi",
    surface: "telephone",
    variante: "texte",
    Rendu: () => {
      const [texte, setTexte] = useState("Get Lucky");
      return <Champ etiquette="Titre" valeur={texte} surChange={setTexte} action={<Bouton taille="carre" aria-label="Envoyer"><Icone nom="droite" /></Bouton>} />;
    },
  },
  {
    nom: "Un nombre à deviner",
    surface: "telephone",
    variante: "nombre",
    Rendu: () => {
      const [saisie, setSaisie] = useState("87");
      return <Champ variante="nombre" etiquette="Ton estimation (0 à 999)" valeur={saisie} surChange={setSaisie} maxLength={3} />;
    },
  },
  {
    nom: "Avec une erreur",
    surface: "telephone",
    variante: "texte",
    Rendu: () => {
      const [pseudo, setPseudo] = useState("Tom");
      return <Champ etiquette="Ton pseudo" valeur={pseudo} surChange={setPseudo} erreur="Ce pseudo est déjà pris." />;
    },
  },
  {
    nom: "Désactivé",
    surface: "telephone",
    variante: "texte",
    Rendu: () => <Champ etiquette="Ta réponse" valeur="Déjà envoyée" surChange={() => undefined} disabled aide="Une seule réponse par manche." />,
  },
];
