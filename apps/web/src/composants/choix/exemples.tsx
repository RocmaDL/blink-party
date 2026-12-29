import { useState } from "react";
import type { Exemple } from "../types";
import { Choix } from "./Choix";

export const exemples: Exemple[] = [
  {
    nom: "Options courtes",
    surface: "telephone",
    variante: "rangee",
    Rendu: () => {
      const [duree, setDuree] = useState<number | null>(30);
      return <Choix etiquette="Durée" options={[15, 30, 45].map((d) => ({ valeur: d, libelle: `${d}\u00a0min` }))} valeur={duree} surChoix={setDuree} />;
    },
  },
  {
    nom: "Avec une précision",
    surface: "telephone",
    variante: "cartes",
    Rendu: () => {
      const [mode, setMode] = useState<string | null>("fete");
      return (
        <Choix
          variante="cartes"
          etiquette="Esprit de la partie"
          options={[
            { valeur: "fete", libelle: "Fête", detail: "Avec rattrapage" },
            { valeur: "competition", libelle: "Compétition", detail: "Sans rattrapage" },
          ]}
          valeur={mode}
          surChoix={setMode}
        />
      );
    },
  },
  {
    nom: "Réponses de quiz",
    surface: "telephone",
    variante: "reponses",
    Rendu: () => {
      const [reponse, setReponse] = useState<string | null>("b");
      return (
        <Choix
          variante="reponses"
          etiquette="Quelle est la capitale de l’Australie ?"
          options={[
            { valeur: "a", libelle: "Sydney" },
            { valeur: "b", libelle: "Canberra" },
            { valeur: "c", libelle: "Melbourne" },
          ]}
          valeur={reponse}
          surChoix={setReponse}
        />
      );
    },
  },
  {
    nom: "Images à reconnaître",
    surface: "telephone",
    variante: "vignettes",
    Rendu: () => {
      const [image, setImage] = useState<string | null>("bouclier");
      return (
        <div style={{ height: 200 }}>
          <Choix
            variante="vignettes"
            etiquette="Ton image préférée"
            // eslint-disable-next-line @next/next/no-img-element -- image locale déjà à sa taille, rien à optimiser.
            options={["Ancre", "Bouclier", "Graine", "Paquet"].map((nom, i) => ({ valeur: nom.toLowerCase(), libelle: <img src={`/objets/${nom.toLowerCase()}.webp`} alt={nom} />, detail: i + 1 }))}
            valeur={image}
            surChoix={setImage}
          />
        </div>
      );
    },
  },
  {
    nom: "Images à montrer en entier",
    surface: "telephone",
    variante: "vignettes",
    Rendu: () => {
      const [pays, setPays] = useState<string | null>(null);
      return (
        <div style={{ height: 200 }}>
          <Choix
            variante="vignettes"
            remplir="contenir"
            etiquette={"Quel est le drapeau de la Suisse\u00a0?"}
            // eslint-disable-next-line @next/next/no-img-element -- drapeau SVG local, rien à optimiser.
            options={["ch", "va", "np", "fr"].map((iso, i) => ({ valeur: iso, libelle: <img src={`/mini-jeux/grand-quiz/drapeaux/${iso}.svg`} alt="" />, detail: "ABCD"[i] }))}
            valeur={pays}
            surChoix={setPays}
          />
        </div>
      );
    },
  },
  {
    nom: "Réponse envoyée",
    surface: "telephone",
    variante: "reponses",
    Rendu: () => (
      <Choix variante="reponses" etiquette="Vrai ou faux" options={[{ valeur: "vrai", libelle: "Vrai" }, { valeur: "faux", libelle: "Faux" }]} valeur="faux" surChoix={() => undefined} verrouille />
    ),
  },
];
