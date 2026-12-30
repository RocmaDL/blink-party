import { Blink } from "../../da";
import { Bouton } from "../bouton/Bouton";
import type { Exemple } from "../types";
import { EcranCentre } from "./EcranCentre";

export const exemples: Exemple[] = [
  {
    nom: "Avant de jouer",
    surface: "telephone",
    variante: "intro",
    Rendu: ({ joueur }) => (
      <EcranCentre variante="intro" joueur={joueur} titre="Compte juste" note="Regarde la télé">
        Devine le nombre de pièces dans le pot{"\u00a0"}: le plus proche gagne.
      </EcranCentre>
    ),
  },
  {
    nom: "Réponse envoyée",
    surface: "telephone",
    variante: "envoye",
    Rendu: ({ joueur }) => (
      <EcranCentre variante="envoye" joueur={joueur} coche geant={42}>
        Réponse envoyée. Regarde la télé.
      </EcranCentre>
    ),
  },
  {
    nom: "Rang final",
    surface: "telephone",
    variante: "resultat",
    Rendu: () => (
      <EcranCentre surtitre="Ton rang" geant={3} note="Tu as dit 42, écart 65.">
        Le bon nombre était <b>107</b>
      </EcranCentre>
    ),
  },
  {
    nom: "Manche perdue",
    surface: "telephone",
    variante: "resultat",
    Rendu: () => (
      <EcranCentre surtitre="Extrait 7" geant="Raté" ton="perte" note="Doris Day">
        <b>Here Comes Santa Claus</b>
      </EcranCentre>
    ),
  },
  { nom: "La télé parle d’abord", surface: "telephone", variante: "resultat", Rendu: () => <EcranCentre geant="…" /> },
  {
    nom: "Un dessin et un bouton",
    surface: "telephone",
    variante: "resultat",
    Rendu: () => (
      <EcranCentre visuel={<Blink largeur={180} />} titre="Partie introuvable" bas={<Bouton large>Saisir un code</Bouton>}>
        Vérifie le code sur la télé.
      </EcranCentre>
    ),
  },
  { nom: "Une panne, sur la télé", surface: "tele", variante: "resultat", Rendu: () => <EcranCentre titre="Le mini-jeu ne se charge pas">La partie continue.</EcranCentre> },
];
