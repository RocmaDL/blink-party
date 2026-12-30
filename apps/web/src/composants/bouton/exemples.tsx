import type { Exemple } from "../types";
import { Icone } from "../icone/Icone";
import { Bouton } from "./Bouton";

export const exemples: Exemple[] = [
  { nom: "Action de l’écran", surface: "telephone", variante: "principal", Rendu: () => <Bouton large>Envoyer</Bouton> },
  { nom: "L’écran n’attend que lui", surface: "telephone", variante: "principal", Rendu: () => <Bouton large appelle>Lancer</Bouton> },
  { nom: "Désactivé", surface: "telephone", variante: "principal", Rendu: () => <Bouton large disabled>Envoyer</Bouton> },
  { nom: "En attente du serveur", surface: "telephone", variante: "principal", Rendu: () => <Bouton large etat="attente">Envoi</Bouton> },
  { nom: "Réponse partie", surface: "telephone", variante: "principal", Rendu: () => <Bouton large etat="fait">Envoyé</Bouton> },
  { nom: "Action secondaire", surface: "telephone", variante: "secondaire", Rendu: () => <Bouton variante="secondaire" taille="moyen">Passer</Bouton> },
  {
    nom: "Dans une ligne",
    surface: "telephone",
    variante: "principal",
    Rendu: () => <Bouton taille="compact">Choisir</Bouton>,
  },
  {
    nom: "Un seul signe",
    surface: "telephone",
    variante: "principal",
    Rendu: () => (
      <Bouton taille="carre" aria-label="Zoomer">
        <Icone nom="plus" />
      </Bouton>
    ),
  },
  { nom: "Acheter un Blink", surface: "telephone", variante: "blink", Rendu: () => <Bouton variante="blink" large>Acheter un Blink</Bouton> },
  { nom: "Sur la télé", surface: "tele", variante: "principal", Rendu: () => <Bouton>Toucher pour lancer le son</Bouton> },
];
